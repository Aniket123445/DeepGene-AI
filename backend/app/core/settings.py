"""API settings, read from environment variables (12-factor style).

| Variable | Default | Meaning |
|---|---|---|
| DEEPGENE_ARTIFACTS_DIR | backend/artifacts | model.keras, preprocessor.joblib, ... |
| DEEPGENE_RESULTS_DIR | <repo>/results | metric/explainability JSON produced in Phases 3-7 |
| DEEPGENE_CORS_ORIGINS | http://localhost:5173 | comma-separated allowed frontend origins |
| DEEPGENE_MAX_MISSING_FRACTION | 0.2 | max share of model genes a sample may miss |
| DEEPGENE_MAX_BATCH_ROWS | 100 | max samples per CSV upload |
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from deepgene import config


def _origins() -> list[str]:
    raw = os.getenv("DEEPGENE_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    return [o.strip() for o in raw.split(",") if o.strip()]


@dataclass
class Settings:
    artifacts_dir: Path = field(default_factory=lambda: Path(
        os.getenv("DEEPGENE_ARTIFACTS_DIR", config.ARTIFACTS_DIR)))
    results_dir: Path = field(default_factory=lambda: Path(
        os.getenv("DEEPGENE_RESULTS_DIR", config.BACKEND_DIR.parent / "results")))
    cors_origins: list[str] = field(default_factory=_origins)
    max_missing_fraction: float = field(
        default_factory=lambda: float(os.getenv("DEEPGENE_MAX_MISSING_FRACTION", "0.2")))
    max_batch_rows: int = field(
        default_factory=lambda: int(os.getenv("DEEPGENE_MAX_BATCH_ROWS", "100")))
    api_version: str = "1.0.0"
