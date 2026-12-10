"""DeepGene AI REST API.

Run (from backend/):   uvicorn app.main:app --reload
Interactive docs:      http://localhost:8000/docs  (Swagger UI)
                       http://localhost:8000/redoc
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.errors import register_error_handlers
from app.core.logging import add_request_logging, configure_logging
from app.core.settings import Settings
from app.routers import info, predict, system
from app.services.model_service import ModelService

logger = logging.getLogger("deepgene.api")

DESCRIPTION = """
Educational cancer-type classification from TCGA gene expression with a deep neural
network (MLP), plus explainability.

**⚠️ Research and education only. Not a medical diagnostic tool.**

Workflow: `GET /api/v1/model/genes` → send expression values to `POST /api/v1/predict`
→ understand the prediction with `POST /api/v1/explain`. Try `GET /api/v1/examples`
for real held-out tumours.
"""


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    configure_logging()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # Load the model ONCE at startup, not on every request.
        try:
            app.state.service = ModelService(settings)
        except FileNotFoundError as exc:
            logger.error("Model not loaded: %s", exc)
            app.state.service = None
        yield

    app = FastAPI(title="DeepGene AI API", version=settings.api_version,
                  description=DESCRIPTION, lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins,
                       allow_methods=["GET", "POST"], allow_headers=["*"])
    add_request_logging(app)
    register_error_handlers(app)
    for r in (system.router, info.router, predict.router):
        app.include_router(r, prefix="/api/v1")
    return app


app = create_app()
