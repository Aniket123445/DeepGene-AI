# Phase 9: Backend testing and stabilisation

## Test suite
**68 tests, 97.3 % line coverage** of `deepgene` + `app` (CI enforces ≥ 80 %:
`--cov-fail-under=80` in `backend/pyproject.toml`). Run in GitHub Actions on every push.

| File | What it covers |
|---|---|
| `test_smoke.py` | environment, TensorFlow forward pass |
| `test_tcga.py`, `test_load_and_eda.py` | barcode parsing, loaders, EDA summary |
| `test_preprocessing.py` | cleaning, stratified split, **leakage guarantees** |
| `test_mlp.py` | architecture, parameter count, overfit-a-tiny-batch check |
| `test_training.py` | metrics, experiment registry, training loop, baselines |
| `test_evaluation_xai.py` | bootstrap CIs, calibration, **IG completeness**, permutation importance |
| `test_api.py` | every endpoint, end-to-end, on a small **real** model (fixtures in `conftest.py`) |
| `test_api_edge_cases.py` | robustness (below) |
| `test_support_modules.py` | download integrity, plots, data loading |

### Edge cases tested
* `NaN`, `Infinity`, `-Infinity` in JSON → 422 (they would otherwise silently corrupt predictions)
* malformed JSON, empty input, > 25,000 genes, wrong types, `top_k` out of range → 422
* numeric strings (`"5.13"`) and negative values (present in batch-corrected data) → accepted
* extreme values (10⁶) → still valid, finite probabilities
* CSV: empty, binary garbage, non-numeric cells (treated as missing), > 100 rows, no file
* unknown routes (404) and wrong HTTP methods (405)
* identical requests give identical outputs (deterministic inference)
* **20 concurrent requests** from 8 threads, all correct
* request-id propagation for tracing

## Stabilisation changes
* **Inference calls the model directly** (`model(x, training=False)`) instead of
  `model.predict`. `predict` builds a data pipeline on every call and isn't meant for
  concurrent threads. Median real-model latency dropped from ≈ 307 ms to ≈ 214 ms
  (CI runner, including test-client overhead).
* Shared test fixtures moved to `conftest.py`; synthetic helpers to `tests/fakes.py`.
* All workflows updated to current action major versions (checkout v7, setup-python v7,
  upload-artifact v7, download-artifact v8, cache v6), which removes the Node 20 deprecation warnings.

## Container
`backend/Dockerfile` (build from the repo root: `docker build -f backend/Dockerfile -t deepgene-api .`)
* `python:3.11-slim`, dependency layer cached separately from code
* runs as **non-root** user (uid 1000), `HEALTHCHECK` on `/api/v1/health`
* configuration through environment variables; artifacts baked in or mounted

Checked automatically:
* **CI, every push:** image builds; without a model the container starts, reports
  `degraded`, serves `/docs`, returns 503 for `/predict`, runs as uid 1000.
* **API bundle workflow:** image built **with the real model**, health `ok`, a held-out AML
  tumour classified correctly in the container
  ([run 48498930359](https://github.com/Aniket123445/DeepGene-AI/actions/runs/48498930359)).

### Known issue for Phase 12
The image is large (**4.29 GB on disk, 1.07 GB compressed**): full TensorFlow plus development
packages from `requirements.lock`. For deployment we will use a runtime-only dependency set
(no pytest/kaggle/jupyter, `tensorflow-cpu`), and check whether that fits free hosting tiers.
The "failed call to cuInit" log line is harmless: TensorFlow looks for a GPU and falls back to CPU.
