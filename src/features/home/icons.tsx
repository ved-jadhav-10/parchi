const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false } as const

export const PillIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="2.2" {...stroke}>
    <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
    <path d="m8.5 8.5 7 7" />
  </svg>
)

export const LeafIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth="2" {...stroke}>
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
)

export const ArrowIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth="2.2" {...stroke}>
    <path d="M5 12h14m-5-5 5 5-5 5" />
  </svg>
)

export const MenuIcon = ({ open }: { open: boolean }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" strokeWidth="2" {...stroke}>
    <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
  </svg>
)

export const PlayIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth="2.4" {...stroke}>
    <path d="M7 4.5v15l12-7.5z" />
  </svg>
)

export const PauseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" strokeWidth="2.4" {...stroke}>
    <path d="M8 5v14M16 5v14" />
  </svg>
)
