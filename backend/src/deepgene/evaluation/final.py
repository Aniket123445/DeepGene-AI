"""Final-evaluation tools: confidence intervals, calibration, confusion analysis.

* **Bootstrap confidence intervals**: the test set is one random sample of 1,482
  tumours. Resampling it (with replacement) 1,000 times shows how much the score
  could change with a different test set. A score without an interval overstates
  certainty.
* **Paired bootstrap difference**: resample the SAME indices for two models, so we
  can say whether model A is genuinely better than model B.
* **Calibration / ECE**: if the model says "90 % confident", it should be right
  ~90 % of the time. Expected Calibration Error = weighted average gap between
  confidence and accuracy across confidence bins.
"""

from __future__ import annotations

import numpy as np
from sklearn.metrics import f1_score, roc_auc_score


def macro_f1(y: np.ndarray, pred: np.ndarray) -> float:
    return float(f1_score(y, pred, average="macro"))


def bootstrap_ci(
    y: np.ndarray, pred_a: np.ndarray, pred_b: np.ndarray | None = None,
    n_boot: int = 1000, seed: int = 0, alpha: float = 0.05,
) -> dict:
    """95 % CI of macro-F1 for model A (and of A minus B if pred_b is given)."""
    rng = np.random.default_rng(seed)
    n = len(y)
    a_scores, diffs = [], []
    for _ in range(n_boot):
        idx = rng.integers(0, n, n)
        a = macro_f1(y[idx], pred_a[idx])
        a_scores.append(a)
        if pred_b is not None:
            diffs.append(a - macro_f1(y[idx], pred_b[idx]))
    lo, hi = 100 * alpha / 2, 100 * (1 - alpha / 2)
    out = {"macro_f1": macro_f1(y, pred_a),
           "ci_low": float(np.percentile(a_scores, lo)),
           "ci_high": float(np.percentile(a_scores, hi))}
    if pred_b is not None:
        d = np.array(diffs)
        out.update({"diff_vs_b": float(macro_f1(y, pred_a) - macro_f1(y, pred_b)),
                    "diff_ci_low": float(np.percentile(d, lo)),
                    "diff_ci_high": float(np.percentile(d, hi)),
                    "p_a_not_better": float((d <= 0).mean())})
    return out


def expected_calibration_error(y: np.ndarray, proba: np.ndarray, n_bins: int = 15) -> dict:
    conf = proba.max(axis=1)
    correct = (proba.argmax(axis=1) == y).astype(float)
    edges = np.linspace(0, 1, n_bins + 1)
    ece, bins = 0.0, []
    for lo, hi in zip(edges[:-1], edges[1:], strict=True):
        m = (conf > lo) & (conf <= hi)
        if m.any():
            gap = abs(correct[m].mean() - conf[m].mean())
            ece += m.mean() * gap
            bins.append({"lo": float(lo), "hi": float(hi), "n": int(m.sum()),
                         "confidence": float(conf[m].mean()),
                         "accuracy": float(correct[m].mean())})
    return {"ece": float(ece), "bins": bins}


def macro_roc_auc(y: np.ndarray, proba: np.ndarray) -> float:
    """One-vs-rest ROC-AUC averaged over classes (threshold-free ranking quality)."""
    return float(roc_auc_score(y, proba, multi_class="ovr", average="macro",
                               labels=np.arange(proba.shape[1])))


def top_confusions(cm: np.ndarray, classes: list[str], k: int = 10) -> list[dict]:
    off = cm.copy()
    np.fill_diagonal(off, 0)
    order = np.dstack(np.unravel_index(np.argsort(off.ravel())[::-1], off.shape))[0][:k]
    return [{"true": classes[i], "predicted": classes[j], "count": int(off[i, j])}
            for i, j in order if off[i, j] > 0]
