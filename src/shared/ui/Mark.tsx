import './mark.css'

/** A triangle for what matters most and a circle for notices, so they differ without colour. */
export const Mark = ({ shape }: { shape: 'serious' | 'notice' }) => (
  <svg className={`mark mark-${shape}`} viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
    {shape === 'serious' ? <path d="M10 2.5 18.5 17h-17z" /> : <circle cx="10" cy="10" r="8" />}
    <path d={shape === 'serious' ? 'M10 8v4M10 14.2v.3' : 'M10 9v5M10 6v.3'} />
  </svg>
)
