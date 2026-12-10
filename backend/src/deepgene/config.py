"""Central project paths and constants.

Every module imports paths from here instead of hard-coding them, so the
same code runs unchanged in Codespaces, on Kaggle, or anywhere else.
"""

import os
from pathlib import Path

# backend/ directory (this file lives in backend/src/deepgene/config.py)
BACKEND_DIR: Path = Path(__file__).resolve().parents[2]

# Allow overriding the data/artifact locations with environment variables.
# On Kaggle we point these at /kaggle/working instead.
DATA_DIR: Path = Path(os.getenv("DEEPGENE_DATA_DIR", BACKEND_DIR / "data"))
ARTIFACTS_DIR: Path = Path(os.getenv("DEEPGENE_ARTIFACTS_DIR", BACKEND_DIR / "artifacts"))

RAW_DIR: Path = DATA_DIR / "raw"
INTERIM_DIR: Path = DATA_DIR / "interim"
PROCESSED_DIR: Path = DATA_DIR / "processed"

# Single global seed for reproducibility (data splits, model init, etc.)
RANDOM_SEED: int = 42

DISCLAIMER: str = (
    "DeepGene AI is an educational research project. "
    "Its outputs are not a medical diagnosis."
)


def ensure_dirs() -> None:
    """Create data/artifact directories if they don't exist."""
    for path in (RAW_DIR, INTERIM_DIR, PROCESSED_DIR, ARTIFACTS_DIR):
        path.mkdir(parents=True, exist_ok=True)
