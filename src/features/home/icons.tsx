const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false } as const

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
