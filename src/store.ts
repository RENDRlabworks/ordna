import { create } from 'zustand'
import { DEFS, type Category } from './model/catalog'
import { canPlace, indexItems, onFloor, onTop, onWall, resizeItems, rotated, settle, squareTo, transformOf, visibleWalls, withChildren } from './model/placement'
import { starterRoom } from './model/starters'
import { firstTime, loadCurrent, loadRooms, loadTheme, saveCurrent, saveRooms, saveTheme, type ThemeChoice } from './model/storage'
import { homeYaw, q4, uid, type Item, type Quarter, type Room, type RoomSize, type RoomType, type SavedRoom } from './model/types'

export type TrayTab = 'paint' | 'floor' | Exclude<Category, 'rugs'>

export interface Drag {
  item: Item
  valid: boolean
  /** The piece is coming from the tray and is not part of the room yet. */
  fresh: boolean
}

interface Undo {
  items: Item[]
  wall: string
  floor: string
  size: RoomSize
}

export interface Toast {
  id: number
  text: string
  undo?: () => void
}

interface State {
  room: Room
  /** Choosing a new room: the previous one waits here in case of cancel. */
  setup: { previous: Room | null } | null
  overlay: null | 'gallery' | 'picture'
  /** Bumped when a different room is loaded, so the scene can restart cleanly. */
  epoch: number
  dirty: boolean
  history: Undo[]
  rooms: SavedRoom[]
  /** Tray item in hand, waiting for a tap in the room. */
  armed: Item | null
  drag: Drag | null
  selected: string | null
  tab: TrayTab
  trayOpen: boolean
  toast: Toast | null
  theme: ThemeChoice

  arm: (def: string) => void
  disarm: () => void
  setDrag: (d: Drag | null) => void
  drop: () => void
  select: (id: string | null) => void
  rotate: () => void
  recolor: (v: number) => void
  remove: () => void
  nudge: (dx: number, dz: number) => void
  undo: () => void
  setFinish: (kind: 'wall' | 'floor', id: string) => void
  setSize: (size: RoomSize) => void
  /** Where the camera has got to. The scene reports it, since that is where it moves. */
  look: (at: { view?: Quarter; yaw?: number; tilt?: number }) => void
  setNight: (night: boolean) => void
  setTab: (t: TrayTab) => void
  setTray: (open: boolean) => void
  beginSetup: () => void
  previewSetup: (type: RoomType, size: RoomSize) => void
  finishSetup: () => void
  cancelSetup: () => void
  save: (quiet?: boolean) => boolean
  open: (id: string) => void
  rename: (id: string, name: string) => void
  deleteRoom: (id: string) => void
  setOverlay: (o: State['overlay']) => void
  say: (text: string, undo?: () => void) => void
  clearToast: (id: number) => void
  setTheme: (t: ThemeChoice) => void
}

/** Set by the scene: renders the current room to a small image, and moves the camera. */
export const camera = {
  thumb: (_room: Room): string => '',
  /** Turns and leans by an angle in radians, from wherever it is now. */
  orbit: (_yaw: number, _tilt = 0) => {},
  /** Back to the nearest corner view, zoomed out. */
  home: () => {},
}

const tabFor: Record<RoomType, TrayTab> = { bedroom: 'beds', living: 'seating', kitchen: 'kitchen', office: 'tables' }

const resumed = loadCurrent()
const saved = loadRooms()
/** Edits made before a reload still count as unsaved, so they are never dropped silently. */
const resumedDirty = !!resumed && resumed.updatedAt > (saved.find((r) => r.id === resumed.id)?.updatedAt ?? resumed.createdAt)
let toastId = 0

function uniqueName(name: string, rooms: SavedRoom[]) {
  const taken = new Set(rooms.map((r) => r.name))
  let n = 2
  let out = name
  while (taken.has(out)) out = `${name} ${n++}`
  return out
}

export const useStore = create<State>()((set, get) => {
  /** Applies a change to the room and remembers how to take it back. */
  const edit = (patch: Partial<Undo>, extra: Partial<State> = {}) => {
    const { room, history } = get()
    const { items, wall, floor, size } = room
    set({
      room: { ...room, ...patch, updatedAt: Date.now() },
      history: [...history.slice(-59), { items, wall, floor, size }],
      dirty: true,
      toast: null,
      ...extra,
    })
  }

  const enter = (room: Room, extra: Partial<State> = {}) =>
    set((s) => ({
      room, epoch: s.epoch + 1, history: [], selected: null, armed: null, drag: null, dirty: false,
      trayOpen: true, tab: tabFor[room.type] ?? 'seating', ...extra,
    }))

  /** Leaving a room with unsaved work tucks it into the gallery instead of asking. */
  const keepWork = () => {
    const { dirty, save } = get()
    return dirty ? save(true) : true
  }

  return {
    room: resumed ?? starterRoom('bedroom', 'm'),
    setup: resumed ? null : { previous: null },
    overlay: null,
    epoch: 0,
    dirty: resumedDirty,
    history: [],
    rooms: saved,
    armed: null,
    drag: null,
    selected: null,
    tab: resumed ? tabFor[resumed.type] ?? 'seating' : 'beds',
    trayOpen: true,
    toast: null,
    theme: loadTheme(),

    arm: (def) => {
      const { armed } = get()
      if (armed?.def === def) return set({ armed: null, drag: null })
      set({ armed: { id: uid(), def, v: 0, r: 0, x: 0, z: 0 }, selected: null, drag: null })
    },
    disarm: () => set({ armed: null, drag: null }),
    setDrag: (drag) => set({ drag }),

    drop: () => {
      const { drag, room } = get()
      if (!drag) return
      if (!drag.valid) {
        if (drag.fresh) get().say('No free space there. Try another spot.')
        return set({ drag: null })
      }
      const { item, fresh } = drag
      const items = fresh ? [...room.items, item] : room.items.map((i) => (i.id === item.id ? item : i))
      edit({ items }, { drag: null, armed: null, selected: item.id })
      if (fresh && firstTime('ordna.hint.drag')) get().say('Drag it to move it around')
    },

    select: (selected) => set({ selected, armed: null, drag: null }),

    rotate: () => {
      const { selected, room, say } = get()
      const item = room.items.find((i) => i.id === selected)
      if (!item) return
      let next: Item | null
      if (item.wall !== undefined) {
        // Wall pieces hop to the other visible wall.
        const other = q4(item.wall === room.view ? room.view + 1 : room.view)
        next = settle(onWall(item, other, -item.x, item.h ?? 3, room.size), room.items, room.size, 5)
      } else next = rotated(item, room.items, room.size)
      if (!next) return say('Not enough space to turn it here.')
      edit({ items: room.items.map((i) => (i.id === item.id ? next : i)) })
    },

    recolor: (v) => {
      const { selected, room } = get()
      edit({ items: room.items.map((i) => (i.id === selected ? { ...i, v } : i)) })
    },

    remove: () => {
      const { selected, room, undo, say } = get()
      if (!selected) return
      const name = DEFS[room.items.find((i) => i.id === selected)!.def].name
      const gone = withChildren(selected, room.items)
      edit({ items: room.items.filter((i) => !gone.has(i.id)) }, { selected: null })
      say(`${name} removed`, undo)
    },

    nudge: (dx, dz) => {
      const { selected, room } = get()
      const item = room.items.find((i) => i.id === selected)
      if (!item) return
      let next: Item | null
      if (item.wall !== undefined) next = onWall(item, item.wall, item.x + dx * 0.5, (item.h ?? 3) - dz * 0.25, room.size)
      else {
        // Screen-relative steps: turn them into world space for the current view.
        const a = squareTo(room.yaw ?? homeYaw(room.view)) * (Math.PI / 2)
        const [wx, wz] = [Math.round(dx * Math.cos(a) + dz * Math.sin(a)), Math.round(-dx * Math.sin(a) + dz * Math.cos(a))]
        const parent = item.on ? room.items.find((i) => i.id === item.on) : undefined
        if (parent) {
          const p = transformOf(parent, indexItems(room.items), room.size)
          const c = Math.cos((p.r * Math.PI) / 2)
          const s = Math.sin((p.r * Math.PI) / 2)
          next = onTop(item, parent, item.x + (wx * c - wz * s) * 0.5, item.z + (wx * s + wz * c) * 0.5, item.r)
        } else next = onFloor(item, item.x + wx * 0.5, item.z + wz * 0.5, room.size)
      }
      if (next && canPlace(next, room.items, room.size)) edit({ items: room.items.map((i) => (i.id === item.id ? next : i)) })
    },

    undo: () => {
      const { history, room } = get()
      const last = history[history.length - 1]
      if (!last) return
      set({ room: { ...room, ...last, updatedAt: Date.now() }, history: history.slice(0, -1), selected: null, armed: null, drag: null, toast: null, dirty: true })
    },

    setFinish: (kind, id) => {
      if (get().room[kind] !== id) edit({ [kind]: id })
    },

    setSize: (size) => {
      const { room, say, undo } = get()
      if (size === room.size) return
      const { items, lost } = resizeItems(room.items, room.size, size, room.view)
      edit({ items, size }, { selected: null, armed: null })
      if (lost) say(lost === 1 ? 'One piece did not fit' : `${lost} pieces did not fit`, undo)
    },

    look: (at) =>
      set((s) => {
        const room = { ...s.room, ...at }
        if (room.view === s.room.view) return { room }
        // Another wall has folded away, along with whatever hung on it.
        const wall = s.room.items.find((i) => i.id === s.selected)?.wall
        const hidden = wall !== undefined && !visibleWalls(room.view).includes(wall)
        return { room, selected: hidden ? null : s.selected, drag: null }
      }),

    setNight: (night) =>
      set((s) => ({
        room: { ...s.room, night }, selected: null, armed: null, drag: null,
        // The tray steps aside so nothing competes with the lights.
        trayOpen: !night,
      })),

    setTab: (tab) => set({ tab, trayOpen: true }),
    setTray: (trayOpen) => set(trayOpen ? { trayOpen } : { trayOpen, armed: null, drag: null }),

    beginSetup: () => {
      if (!keepWork()) return
      const { room } = get()
      enter(starterRoom('bedroom', 'm'), { setup: { previous: room }, overlay: null })
    },
    previewSetup: (type, size) => enter(starterRoom(type, size)),
    finishSetup: () => set((s) => ({ setup: null, trayOpen: true, room: { ...s.room, name: uniqueName(s.room.name, s.rooms) } })),
    cancelSetup: () => {
      const previous = get().setup?.previous
      if (previous) enter(previous, { setup: null, dirty: false })
    },

    save: (quiet) => {
      const { room, rooms, say } = get()
      const entry: SavedRoom = { ...room, updatedAt: Date.now(), thumb: camera.thumb(room) }
      const next = [entry, ...rooms.filter((r) => r.id !== room.id)]
      if (!saveRooms(next)) {
        say('Storage is full. Delete an older room and try again.')
        return false
      }
      set({ rooms: next, dirty: false })
      if (!quiet) say(rooms.some((r) => r.id === room.id) ? 'Saved' : 'Saved to your gallery')
      return true
    },

    open: (id) => {
      if (id !== get().room.id && !keepWork()) return
      const found = get().rooms.find((r) => r.id === id)
      if (!found) return
      if (id === get().room.id && get().dirty) return set({ overlay: null })
      const { thumb: _thumb, ...room } = found
      enter(room, { overlay: null, setup: null, trayOpen: !room.night })
    },

    rename: (id, name) => {
      const clean = name.trim().slice(0, 40)
      if (!clean) return
      const rooms = get().rooms.map((r) => (r.id === id ? { ...r, name: clean } : r))
      saveRooms(rooms)
      set((s) => ({ rooms, room: s.room.id === id ? { ...s.room, name: clean } : s.room }))
    },

    deleteRoom: (id) => {
      const before = get().rooms
      const gone = before.find((r) => r.id === id)
      const rooms = before.filter((r) => r.id !== id)
      saveRooms(rooms)
      set({ rooms })
      get().say(`${gone?.name ?? 'Room'} deleted`, () => {
        saveRooms(before)
        set({ rooms: before })
      })
    },

    setOverlay: (overlay) => set({ overlay, selected: null, armed: null, drag: null }),
    say: (text, undo) => set({ toast: { id: ++toastId, text, undo } }),
    clearToast: (id) => set((s) => (s.toast?.id === id ? { toast: null } : s)),
    setTheme: (theme) => {
      saveTheme(theme)
      set({ theme })
    },
  }
})

/** Keeps the room in progress safe across reloads. */
let timer = 0
useStore.subscribe((s, prev) => {
  if (s.room === prev.room && s.setup === prev.setup) return
  if (s.setup) return
  clearTimeout(timer)
  timer = window.setTimeout(() => saveCurrent(useStore.getState().room), 250)
})
window.addEventListener('pagehide', () => {
  const s = useStore.getState()
  if (!s.setup) saveCurrent(s.room)
})
