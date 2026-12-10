"""Load the model-ready arrays produced by scripts/build_dataset.py (Phase 4)."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from deepgene import config


@dataclass
class Splits:
    x_train: np.ndarray
    y_train: np.ndarray
    x_val: np.ndarray
    y_val: np.ndarray
    classes: list[str]

    @property
    def n_features(self) -> int:
        return self.x_train.shape[1]

    @property
    def n_classes(self) -> int:
        return len(self.classes)


def load_train_val(processed: Path | None = None, artifacts: Path | None = None) -> Splits:
    """Load ONLY train and validation. The test set is not loaded in Phase 6 at all."""
    p = processed or config.PROCESSED_DIR
    a = artifacts or config.ARTIFACTS_DIR
    return Splits(
        x_train=np.load(p / "X_train.npy"),
        y_train=np.load(p / "y_train.npy"),
        x_val=np.load(p / "X_val.npy"),
        y_val=np.load(p / "y_val.npy"),
        classes=json.loads((a / "label_classes.json").read_text()),
    )
