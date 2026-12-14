import { Composition } from 'remotion'
import { DeepGeneDemo, TOTAL } from './DeepGeneDemo'
import { Thumbnail } from './Thumbnail'

export const Root = () => (
  <>
    <Composition id="DeepGeneDemo" component={DeepGeneDemo} durationInFrames={TOTAL} fps={30} width={1920} height={1080} />
    <Composition id="Thumbnail" component={Thumbnail} durationInFrames={1} fps={30} width={1920} height={1080} />
  </>
)
