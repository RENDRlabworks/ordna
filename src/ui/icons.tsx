import type { ReactNode } from 'react'

const make = (paths: ReactNode) =>
  function Icon({ size = 22 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {paths}
      </svg>
    )
  }

export const RoomsIcon = make(<><rect x="4" y="4" width="7" height="7" rx="2.4" /><rect x="13" y="4" width="7" height="7" rx="2.4" /><rect x="4" y="13" width="7" height="7" rx="2.4" /><rect x="13" y="13" width="7" height="7" rx="2.4" /></>)
export const UndoIcon = make(<path d="M8.5 5.5 4.5 9.5l4 4M5 9.5h9a5 5 0 0 1 0 10h-3" />)
export const PictureIcon = make(<><path d="M4 9.2A2.7 2.7 0 0 1 6.7 6.5h1l1.2-1.7a1.6 1.6 0 0 1 1.3-.7h3.6c.5 0 1 .3 1.3.7l1.2 1.7h1A2.7 2.7 0 0 1 20 9.2v7.6a2.7 2.7 0 0 1-2.7 2.7H6.7A2.7 2.7 0 0 1 4 16.8Z" /><circle cx="12" cy="12.8" r="3.3" /></>)
export const TurnLeftIcon = make(<><path d="M4.5 13.5c0 2.8 3.4 5 7.5 5s7.5-2.2 7.5-5-3.4-5-7.5-5c-1.2 0-2.4.2-3.4.5" /><path d="M10.8 5.6 7.8 9l3.4 2.9" /></>)
export const TurnRightIcon = make(<><path d="M19.5 13.5c0 2.8-3.4 5-7.5 5s-7.5-2.2-7.5-5 3.4-5 7.5-5c1.2 0 2.4.2 3.4.5" /><path d="M13.2 5.6l3 3.4-3.4 2.9" /></>)
export const RotateIcon = make(<><path d="M19 12a7 7 0 1 1-2.2-5.1" /><path d="M19.4 3.8v4h-4" /></>)
export const TrashIcon = make(<path d="M5 7h14M10 7V5.4c0-.5.4-.9.9-.9h2.2c.5 0 .9.4.9.9V7M7 7l.7 10.2a2 2 0 0 0 2 1.8h4.6a2 2 0 0 0 2-1.8L17 7M10.6 11v4.2M13.4 11v4.2" />)
export const CloseIcon = make(<path d="m7 7 10 10M17 7 7 17" />)
export const CheckIcon = make(<path d="m5.5 12.5 4.2 4.2 8.8-9.2" />)
export const PlusIcon = make(<path d="M12 5.5v13M5.5 12h13" />)
export const ChevronUp = make(<path d="m6.5 14 5.5-5 5.5 5" />)
export const DownloadIcon = make(<path d="M12 4.5v10M7.8 10.6l4.2 4 4.2-4M5 18.8h14" />)
export const ShareIcon = make(<path d="M12 14.5v-10M7.8 8.4 12 4.4l4.2 4M6.5 12v5a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-5" />)
export const PencilIcon = make(<path d="m5 19 .8-3.6L15.6 5.6a1.6 1.6 0 0 1 2.3 0l.5.5a1.6 1.6 0 0 1 0 2.3l-9.8 9.8Z" />)
export const SunIcon = make(<><circle cx="12" cy="12" r="3.8" /><path d="M12 3.8v1.4M12 18.8v1.4M3.8 12h1.4M18.8 12h1.4M6.2 6.2l1 1M16.8 16.8l1 1M17.8 6.2l-1 1M7.2 16.8l-1 1" /></>)
export const MoonIcon = make(<path d="M18.8 14.2A7.4 7.4 0 0 1 9.8 5.2a7.4 7.4 0 1 0 9 9Z" />)
export const AutoIcon = make(<><circle cx="12" cy="12" r="7.5" /><path d="M12 4.5v15a7.5 7.5 0 0 0 0-15Z" fill="currentColor" /></>)

export const TypeIcons = {
  bedroom: make(<path d="M4 18.5v-12M4 15.5h16M20 18.5v-4.6a2.6 2.6 0 0 0-2.6-2.6H4M7 11.2V10a1.6 1.6 0 0 1 1.6-1.6h2A1.6 1.6 0 0 1 12.2 10v1.2" />),
  living: make(<path d="M6.5 11V8.6A2.6 2.6 0 0 1 9.1 6h5.8a2.6 2.6 0 0 1 2.6 2.6V11M4 12.4a1.7 1.7 0 0 1 3.4 0v1.3h9.2v-1.3a1.7 1.7 0 0 1 3.4 0v3.2a1.9 1.9 0 0 1-1.9 1.9H5.9A1.9 1.9 0 0 1 4 15.6ZM6.5 17.5V19M17.5 17.5V19" />),
  kitchen: make(<path d="M5.5 11h13v4.8a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3ZM3.5 13h2M18.5 13h2M8.8 7.8c-.8-1 .8-1.6 0-2.8M12 7.8c-.8-1 .8-1.6 0-2.8M15.2 7.8c-.8-1 .8-1.6 0-2.8" />),
  office: make(<><rect x="5.5" y="4.8" width="13" height="8.7" rx="2" /><path d="M12 13.5v2.7M3.8 16.2h16.4M6 16.2v3M18 16.2v3" /></>),
}
