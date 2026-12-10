"""Prediction and per-sample explanation endpoints."""

import io
from typing import Annotated

import pandas as pd
from fastapi import APIRouter, File, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.core.errors import APIError
from app.dependencies import Service
from app.schemas.models import (
    BatchPredictionResult,
    ExplainRequest,
    ExplanationResult,
    PredictionResult,
    PredictRequest,
)

router = APIRouter()
MAX_UPLOAD_BYTES = 20 * 1024 * 1024


@router.post("/predict", response_model=PredictionResult, tags=["prediction"],
             summary="Classify one tumour sample")
async def predict(req: PredictRequest, svc: Service):
    # Model inference is CPU-bound: run it in a worker thread so the server stays responsive.
    return (await run_in_threadpool(svc.predict, [req.expression], req.top_k))[0]


@router.post("/predict/batch", response_model=list[BatchPredictionResult], tags=["prediction"],
             summary="Classify samples from a CSV (rows = samples, first column = sample id)")
async def predict_batch(file: Annotated[UploadFile, File()], svc: Service):
    raw = await file.read()
    if len(raw) > MAX_UPLOAD_BYTES:
        raise APIError(413, "FILE_TOO_LARGE", "CSV must be at most 20 MB.")
    try:
        df = pd.read_csv(io.BytesIO(raw), index_col=0)
    except Exception as exc:  # noqa: BLE001
        raise APIError(400, "INVALID_CSV", f"Could not parse CSV: {exc}") from exc
    if df.empty:
        raise APIError(400, "INVALID_CSV", "CSV contains no samples.")
    if len(df) > svc.settings.max_batch_rows:
        raise APIError(413, "TOO_MANY_ROWS",
                       f"At most {svc.settings.max_batch_rows} samples per request.")
    df = df.apply(pd.to_numeric, errors="coerce")
    samples = [{str(g): float(v) for g, v in row.dropna().items()} for _, row in df.iterrows()]
    results = await run_in_threadpool(svc.predict, samples, 5)
    return [{"sample_id": str(sid), "result": r} for sid, r in zip(df.index, results, strict=True)]


@router.post("/explain", response_model=ExplanationResult, tags=["explainability"],
             summary="Explain one prediction with Integrated Gradients")
async def explain(req: ExplainRequest, svc: Service):
    return await run_in_threadpool(svc.explain, req.expression, req.target_class, req.top_k)
