# DeepGene AI · demo video

An 86-second, 1920×1080, 30 fps product video made with [Remotion](https://www.remotion.dev) (React + TypeScript).
Every screen is a real capture of the live site; every number comes from the project's own results.
The soundtrack (pad, pulse, whooshes, impacts) is generated from scratch with FFmpeg, so it is free of copyright.
There is no voice-over: on-screen text tells the story, which also suits LinkedIn's muted autoplay.

This folder is separate from the app: nothing here is imported by `frontend/` or `backend/`.

## Scenes
| Time | Scene | File |
|---|---|---|
| 0–8 s | DNA helix + logo reveal | `src/scenes/S1Intro.tsx` |
| 8–18 s | Platform overview (landing, dashboard) | `S2Overview.tsx` |
| 18–35 s | Data → neural network → test results | `S3Engine.tsx` |
| 35–50 s | Classify a tumour, explanation | `S4Explain.tsx` |
| 50–68 s | GeneBot chats | `S5GeneBot.tsx` |
| 68–78 s | Tech stack | `S6Stack.tsx` |
| 78–86 s | Closing + disclaimer | `S7Closing.tsx` |

## Render it again (MacBook Air M4, 16 GB: about 5 minutes)
```bash
cd demo-video
npm install
npm run capture    # optional: re-record real screens from the live site (opens a browser window)
npm run audio      # rebuild audio/soundtrack.wav
npm run render     # out/video-silent.mp4, then adds the soundtrack -> out/DeepGene-AI-demo.mp4
npm run thumbnail  # out/thumbnail.png
npm run studio     # optional: live editor in the browser to tweak scenes
```
Needs Node 20+ and FFmpeg (`brew install ffmpeg`). The first GeneBot capture downloads its AI model (about 1 GB, cached in `.browser-profile/`).

Scene timings live in `src/DeepGeneDemo.tsx`; if you move a cut, move the matching whoosh in `scripts/make-audio.sh`.
Remotion is free for individuals and small teams; see its license for companies.
