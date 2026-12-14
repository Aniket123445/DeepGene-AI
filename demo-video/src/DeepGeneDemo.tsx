import { AbsoluteFill, Sequence } from 'remotion'
import { SceneFade } from './ui'
import { S1Intro } from './scenes/S1Intro'
import { S2Overview } from './scenes/S2Overview'
import { S3Engine } from './scenes/S3Engine'
import { S4Explain } from './scenes/S4Explain'
import { S5GeneBot } from './scenes/S5GeneBot'
import { S6Stack } from './scenes/S6Stack'
import { S7Closing } from './scenes/S7Closing'

// Scene boundaries in seconds; audio/make-audio.sh puts a whoosh on each cut.
const SCENES = [[0, 8, S1Intro], [8, 18, S2Overview], [18, 35, S3Engine], [35, 50, S4Explain], [50, 68, S5GeneBot], [68, 78, S6Stack], [78, 86, S7Closing]] as const
export const TOTAL = 86 * 30

export function DeepGeneDemo() {
  return (
    <AbsoluteFill style={{ background: '#08130d' }}>
      {SCENES.map(([a, b, Scene]) => (
        <Sequence key={a} from={a * 30} durationInFrames={(b - a) * 30}>
          <SceneFade dur={(b - a) * 30}><Scene /></SceneFade>
        </Sequence>
      ))}
    </AbsoluteFill>
  )
}
