"""Classification metrics shared by every model (MLP and baselines).

Why several metrics? With a 30x class imbalance, plain accuracy is dominated by
large classes (a model that ignores cholangiocarcinoma loses <1 % accuracy).
* macro-F1: F1 per class, then a plain average -> every cancer type counts equally.
  This is our PRIMARY metric for model selection.
* balanced accuracy: mean per-class recall.
* log loss: punishes confident wrong probabilities (we output probabilities, so
  their quality matters, not just the arg-max).
"""

from __future__ import annotations

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    f1_score,
    log_loss,
)


def compute_metrics(y_true: np.ndarray, proba: np.ndarray) -> dict[str, float]:
    n_classes = proba.shape[1]
    y_pred = proba.argmax(axis=1)
    clipped = np.clip(proba, 1e-7, 1.0)
    clipped = clipped / clipped.sum(axis=1, keepdims=True)
    return {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "balanced_accuracy": float(balanced_accuracy_score(y_true, y_pred)),
        "macro_f1": float(f1_score(y_true, y_pred, average="macro")),
        "weighted_f1": float(f1_score(y_true, y_pred, average="weighted")),
        "log_loss": float(log_loss(y_true, clipped, labels=np.arange(n_classes))),
    }
