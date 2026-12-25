# Ordna

An isometric room to furnish. Pick a bedroom, living room, kitchen or office, arrange the pieces, then switch to night and watch the lamps come on one by one.

Mobile first, light and dark menus, no accounts and no outside services. Rooms live in `localStorage` on your device.

## Run it

```sh
npm install
npm run dev      # local server
npm test         # placement rules, catalogue and starter rooms
npm run build    # type check and production build into dist/
```

It is a static Vite site, so Vercel needs no configuration.

## Controls

| | Touch | Keyboard |
| --- | --- | --- |
| Place | Tap a card, then a tile. Or pull the card up into the room | |
| Move | Drag the item | Arrow keys |
| Rotate, recolour, delete | Buttons above the tray | `R`, `Delete` |
| Turn the room | Swipe an empty spot, or the corner buttons | `Q`, `E` |
| Zoom | Pinch, or scroll | |
| Night | The switch at the top | `N` |
| Undo | Arrow at the top | `Ctrl` or `Cmd` + `Z` |

## How it fits together

- `src/model/catalog.ts` holds every item: footprint, colours, lights, and the code that builds its shape. Add an entry there and it appears in the tray, thumbnail included.
- `src/model/builder.ts` merges simple shapes into one mesh with smooth curves and crisp edges, so each item costs one draw call.
- `src/model/placement.ts` has the grid rules as pure functions: snapping, collisions, tabletops, walls, resizing.
- `src/scene/director.ts` runs everything that moves. The canvas only draws while something is changing.
- `src/scene/daylight.ts` blends the day, dusk and night moods.
- `src/scene/Atmosphere.tsx` shares five real lights among whatever is switched on. Everything else glows through emissive colour and halos, which keeps phones smooth.
- `src/scene/snapshot.ts` renders the PNG export and gallery pictures.
