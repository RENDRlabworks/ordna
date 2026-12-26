import type { ReactNode } from 'react'

const make = (paths: ReactNode) =>
  function Icon({ size = 22 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {paths}
      </svg>
    )
  }

export const RoomsIcon = make(<path d="M4.5 4.5h6v6h-6ZM13.5 4.5h6v6h-6ZM4.5 13.5h6v6h-6ZM13.5 13.5h6v6h-6Z" />)
export const UndoIcon = make(<path d="M8.5 5 4.5 9l4 4M5 9h9.5a5 5 0 0 1 5 5v5" />)
export const PictureIcon = make(<><path d="M3.5 8a1 1 0 0 1 1-1h3.2l1.6-2.5h5.4L16.3 7h3.2a1 1 0 0 1 1 1v10.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1Z" /><circle cx="12" cy="13" r="3.4" /></>)
export const ChevronLeft = make(<path d="m14 6.5-5.5 5.5 5.5 5.5" />)
export const ChevronRight = make(<path d="m10 6.5 5.5 5.5-5.5 5.5" />)
export const RotateIcon = make(<><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5L19.5 9" /><path d="M19.5 4v5h-5" /></>)
export const TrashIcon = make(<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.3 11v4.8M13.7 11v4.8" />)
export const CloseIcon = make(<path d="m7 7 10 10M17 7 7 17" />)
export const ChevronDown = make(<path d="m6.5 9.5 5.5 5.5 5.5-5.5" />)
export const PlusIcon = make(<path d="M12 5.5v13M5.5 12h13" />)
export const ChevronUp = make(<path d="m6.5 14.5 5.5-5.5 5.5 5.5" />)
export const DownloadIcon = make(<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4.5 19.5h15" />)
export const ShareIcon = make(<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M6 12.5v7h12v-7" />)
export const PencilIcon = make(<path d="m4.5 19.5.9-4L16 4.9l3.1 3.1L8.5 18.6Z" />)
export const SunIcon = make(<><circle cx="12" cy="12" r="3.8" /><path d="M12 3.8v1.4M12 18.8v1.4M3.8 12h1.4M18.8 12h1.4M6.2 6.2l1 1M16.8 16.8l1 1M17.8 6.2l-1 1M7.2 16.8l-1 1" /></>)
export const MoonIcon = make(<path d="M18.8 14.2A7.4 7.4 0 0 1 9.8 5.2a7.4 7.4 0 1 0 9 9Z" />)
export const AutoIcon = make(<><circle cx="12" cy="12" r="7.5" /><path d="M12 4.5v15a7.5 7.5 0 0 0 0-15Z" fill="currentColor" /></>)

export const TypeIcons = {
  bedroom: make(<path d="M3.5 19v-6.5h17V19M3.5 16h17M5.5 12.5V6h13v6.5M8 12.5v-2.8h8v2.8" />),
  living: make(<path d="M6 11V6.5h12V11M3.5 11H6v3.5h12V11h2.5v7h-17ZM5.5 18v1.8M18.5 18v1.8" />),
  kitchen: make(<path d="M4 9.5h16M5 9.5v10h14v-10M12 9.5v10M9 13h.01M15 13h.01M8 9.5V5h5v2" />),
  office: make(<path d="M3.5 13.5h17M5.5 13.5v6M18.5 13.5v6M12.5 13.5h6v3.5h-6ZM7 4.5h8.5v6H7ZM11.2 10.5v3" />),
}
