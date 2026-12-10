# DeepGene AI REST API (Phase 8)

FastAPI backend in `backend/app/`. Interactive documentation is generated automatically:
**`/docs`** (Swagger UI) and **`/redoc`**. All endpoints are under `/api/v1`.

> ⚠️ Educational and research use only. Every prediction carries a disclaimer field.

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness + whether the model is loaded (`ok` / `degraded`) |
| GET | `/dataset/info` | Dataset facts from EDA and preprocessing |
| GET | `/model/info` | Architecture, classes, parameter count, preprocessing steps |
| GET | `/model/genes` | The 5,000 genes the model uses |
| GET | `/model/performance` | Test-set metrics + validation experiment table |
| GET | `/explain/global` | Precomputed global and per-class gene importance |
| GET | `/examples`, `/examples/{id}` | One held-out **test** tumour per cancer type |
| POST | `/predict` | Classify one sample |
| POST | `/predict/batch` | Classify up to 100 samples from a CSV upload |
| POST | `/explain` | Integrated Gradients explanation for one sample |

### Input format
Raw expression values in the training data's units (UCSC Xena TCGA PANCAN EB++, log scale),
keyed by gene symbol:
```json
POST /api/v1/predict
{"expression": {"KLK3": 15.2, "TG": 1.3, "ALB": 2.0, "...": 0.0}, "top_k": 5}
```
* Unknown genes are ignored (counted in `genes_ignored`).
* Missing model genes are filled with **training medians** (counted in `genes_imputed`,
  with a warning). If more than 20 % of model genes are missing, the request is rejected
  (`TOO_MANY_MISSING_GENES`).

CSV for `/predict/batch`: rows = samples, first column = sample id, other columns = genes.

### Error format (all errors)
```json
{"error": {"code": "TOO_MANY_MISSING_GENES", "message": "...", "details": {}}}
```
Codes: `VALIDATION_ERROR` (422), `TOO_MANY_MISSING_GENES` (422), `UNKNOWN_CLASS` (422),
`INVALID_CSV` (400), `FILE_TOO_LARGE` / `TOO_MANY_ROWS` (413), `EXAMPLE_NOT_FOUND` /
`REPORT_NOT_FOUND` (404), `MODEL_NOT_LOADED` (503), `INTERNAL_ERROR` (500).

## Design
* **App factory** (`create_app`) + **lifespan**: the model is loaded once at startup. If
  artifacts are missing, the API still starts and reports `degraded` instead of crashing.
* **Service layer** (`services/model_service.py`) holds all ML logic; routers stay thin.
* **Same preprocessing as training**: the saved Phase 4 pipeline is applied unchanged.
* **Pydantic** validates every request; responses use typed models, shown in `/docs`.
* **CPU-bound inference runs in a thread pool**, so one slow request doesn't block the server.
* **Request logging**: one line per request with request id, status and duration; the
  `X-Request-ID` header is returned to clients.
* **CORS**: only configured frontend origins (default `http://localhost:5173`).
* **Configuration via environment variables**: see `backend/app/core/settings.py`.

## Testing
* `backend/tests/test_api.py`: 24 end-to-end tests on a small but **real** model and pipeline
  built by the production code (runs in CI on every push).
* **API bundle** workflow: assembles the real artifacts, exports 33 held-out examples and
  smoke-tests every endpoint on the real model
  ([run 48497194701](https://github.com/Aniket123445/DeepGene-AI/actions/runs/48497194701)):
  **31/33 examples correct**, median `/predict` latency ≈ 0.3 s, `/explain` ≈ 0.4 s
  (GitHub-hosted runner, including test-client overhead).
  The two misses (cholangiocarcinoma → liver, kidney clear cell → chromophobe) match the
  confusions seen in Phase 7.

### Observation: imputation and confidence
The AML example had **925 of 5,000** model genes missing (18.5 %, just under the 20 % limit) and
was still classified with probability 1.000. In TCGA, AML samples systematically lack these
genes, so the imputed "median block" may itself be a strong AML signal: the
imputation shortcut discussed in `docs/preprocessing.md`. API users should treat
predictions with many imputed genes with extra caution.

## Running it
The model files are produced in the cloud (`API bundle` workflow artifact, kept 90 days):
```bash
cd backend
gh run download <api-bundle-run-id> -n api-bundle -D artifacts
uvicorn app.main:app --reload        # then open http://localhost:8000/docs
```
Requires Python 3.11 with `requirements.lock` installed (e.g. in GitHub Codespaces, where the
dev container sets this up and forwards port 8000). Deployment is part of Phase 12.
