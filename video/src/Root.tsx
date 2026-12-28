import { Composition } from 'remotion'
import { Film, type FilmProps } from './Film'
import { FPS, H, W } from './tokens'
import { TOTAL } from './timeline'

export const Root: React.FC = () => (
  <Composition
    id="Film"
    component={Film as React.FC<FilmProps>}
    durationInFrames={TOTAL}
    fps={FPS}
    width={W}
    height={H}
    defaultProps={{ lang: 'en' }}
  />
)
