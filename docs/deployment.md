# Deployment (Phase 12)

**Live site: https://aniket123445.github.io/DeepGene-AI/** — free, no server, no sleep.

## Why the model runs in the browser
The plan was GitHub Pages (website) + a free Hugging Face Docker Space (FastAPI + TensorFlow).
When deploying, Hugging Face returned **HTTP 402**: Docker/Gradio Spaces now require a paid
PRO plan. Other free hosts give 512 MB RAM (too little for TensorFlow) or need a card.

The trained network is small (2.7 M parameters), so the website runs it itself:

| Piece | Where |
|---|---|
| Export (weights + medians + scaler) | `backend/scripts/export_web_model.py`, workflow `export-web-model.yml` |
| Inference, Integrated Gradients, CSV parsing | `frontend/src/model/engine.ts` |
| Model files (10.9 MB weights, float32) | `frontend/public/model/` |
| Reports (metrics, dataset, global XAI) | JSON recorded from the real API |

BatchNorm is folded into the preceding Dense layer (`W' = W·s`, `b' = β − μ·s`,
`s = γ/√(σ²+ε)`), an exact transformation at inference time.

## Verification (nothing approximated silently)
1. **Python, vs TensorFlow** (export workflow, 33 held-out tumours):
   preprocessing max diff 1.6e-6 · probabilities max diff 2.1e-7 · IG max relative diff 3.2e-7.
2. **TypeScript, vs the real API** (`frontend/src/test/engine.test.ts`): all 33 recorded
   predictions (every probability within 1e-4, same imputed/ignored gene counts) and all
   33 recorded explanations (same top-5 genes, attributions within 1 %) reproduced.
3. **Live site**: prostate tumour → prostate (100 %), top genes KLK3, KLK2, NKX3-1, HOXB13;
   CSV with a thyroid and a liver tumour → both correct.

Privacy bonus: uploaded CSV files never leave the visitor's computer.

## The API still exists
The FastAPI service (`backend/app`) remains the reference implementation: Docker image
(slimmed to runtime-only dependencies with `tensorflow-cpu`), 68 backend tests, and 14
Playwright end-to-end tests against it in CI. `deploy-api.yml` can publish it to a
Hugging Face Space for anyone with a PRO account.

## Workflows
| Workflow | Does |
|---|---|
| `deploy-web.yml` | tests + builds the site, publishes to GitHub Pages on every push to `frontend/` |
| `export-web-model.yml` | exports and verifies the browser model from a trained bundle |
| `e2e.yml` | real-model Docker API + live-mode site, Playwright desktop + mobile |
| `deploy-api.yml` | optional Hugging Face Space deploy (needs PRO) |

## Known limits
- First classification downloads ~10 MB once (cached afterwards).
- Model files live in the repo; the 90-day Actions artifacts are no longer needed to serve it.

## Vercel (alternative host)

The site is static, so Vercel's free Hobby plan (personal, non-commercial use) can host it too.
`frontend/vercel.json` sets the build (`npm run build` → `dist/`), sends every page address
to `index.html` (so links like `/dashboard` work when refreshed), and sets cache headers.

One-time setup (done by the repository owner in the browser):
1. Sign in at vercel.com with GitHub and choose **Add New → Project**.
2. Import `DeepGene-AI` and set **Root Directory** to `frontend`. Leave the other settings
   (they come from `vercel.json`); no environment variables are needed, the base path is `/`.
3. Deploy. Every push to `main` then redeploys, and pull requests get preview links.

GitHub Pages keeps working in parallel until its workflow is switched off.
