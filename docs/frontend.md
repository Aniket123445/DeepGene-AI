# Frontend (Phases 10–11)

React 19 + TypeScript + Tailwind 4 (Vite), TanStack Query, React Router, Recharts.

## Design: "forest atlas"
Cream paper, deep-forest ink and sage accents; clay is used only for evidence that *opposes*
a prediction and for mistakes. Fraunces (display) + IBM Plex Sans/Mono, self-hosted.
Signature elements: the expression barcode (drawn from a real tumour), square "FIG." specimen
cards, `/path` navigation. Light and dark themes are CSS variables in `src/index.css`.

## Data modes
| Mode | How | Data |
|---|---|---|
| `browser` (default, GitHub Pages) | `npm run dev` / `npm run build` | network runs in the page (`src/model/engine.ts`); reports recorded from the real API |
| `live` | `npm run build:live`, or `VITE_API_MODE=live npm run dev` | FastAPI at `/api` (proxied to `API_TARGET`, default `127.0.0.1:8000`) |

Nothing is invented in either mode. See [deployment.md](deployment.md).

## Pages
`/` landing · `/dashboard` · `/dataset` · `/analytics` (per-class metrics) · `/performance`
(confusion matrix, calibration, curves, experiments) · `/classify` (single + CSV batch) ·
`/explain` (per-class and global attributions) · `/methodology` (pipeline and limitations).

## Tests
- **Unit / component** (Vitest + Testing Library, `npm test`): every page renders the recorded data; classify flow.
- **End-to-end** (Playwright, `.github/workflows/e2e.yml`): production Docker image with the real model +
  production build in live mode, Chromium desktop and mobile. Covers health, every page, live classification
  with explanation, CSV batch upload, error handling, dark mode. First run: 14/14 passed.
