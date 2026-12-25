import { useEffect, useState } from 'react'
import { capture, pictureBlob } from '../scene/snapshot'
import { useStore } from '../store'
import { CloseIcon, DownloadIcon, ShareIcon } from './icons'

const canShare = () => {
  try {
    return !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] })
  } catch {
    return false
  }
}

export function Picture() {
  const { setOverlay, say, room } = useStore.getState()
  const [time, setTime] = useState<'day' | 'night'>(room.night ? 'night' : 'day')
  const [views, setViews] = useState<{ day: string; night: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const shot = (t: 'day' | 'night') => capture(840, t)?.toDataURL('image/jpeg', 0.92) ?? ''
    const id = setTimeout(() => setViews({ day: shot('day'), night: shot('night') }), 40)
    return () => clearTimeout(id)
  }, [])

  const make = async (share: boolean) => {
    setBusy(true)
    const blob = await pictureBlob(time)
    setBusy(false)
    if (!blob) return say('The picture could not be made. Try again.')
    const slug = room.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'room'
    const name = `ordna-${slug}-${time}.png`
    if (share) {
      await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] }).catch(() => {})
      return
    }
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: name })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    setOverlay(null)
    say('Picture saved')
  }

  return (
    <div className="sheet-wrap" onClick={(e) => e.target === e.currentTarget && setOverlay(null)}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label="Take a picture">
        <div className="setup-head">
          <h1>Take a picture</h1>
          <button className="round flat" onClick={() => setOverlay(null)} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="preview" data-time={time}>
          {views && <><img src={views.day} alt="Your room by day" /><img src={views.night} alt="Your room at night" className="after" /></>}
        </div>
        <div className="segment" role="radiogroup" aria-label="Time of day">
          <button role="radio" aria-checked={time === 'day'} onClick={() => setTime('day')}>Day</button>
          <button role="radio" aria-checked={time === 'night'} onClick={() => setTime('night')}>Night</button>
        </div>
        <div className="sheet-actions">
          {canShare() && <button className="secondary" disabled={busy} onClick={() => make(true)}><ShareIcon size={20} />Share</button>}
          <button className="primary wide" disabled={busy} onClick={() => make(false)}><DownloadIcon size={20} />Save picture</button>
        </div>
      </section>
    </div>
  )
}
