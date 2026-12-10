"""Aggregate per-sample attributions into gene-level importance, plus checks.

Global importance of gene g = mean over samples of |attribution of g|.
Per-class importance = mean SIGNED attribution over samples of that class
(positive = higher expression pushed toward that class).

Limitations (also in docs/evaluation.md):
* Importance shows what the MODEL uses, i.e. statistical association in TCGA data,
  NOT biological causation. A gene can rank high because it marks the tissue of
  origin, a batch, or a correlated partner gene.
* Correlated genes share credit unpredictably: a gene with low importance may
  still carry signal that a correlated gene "took".
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.metrics import f1_score


def global_importance(attr: np.ndarray, genes: list[str]) -> pd.Series:
    return pd.Series(np.abs(attr).mean(axis=0), index=genes).sort_values(ascending=False)


def per_class_top(attr: np.ndarray, y: np.ndarray, genes: list[str], classes: list[str],
                  k: int = 10) -> dict[str, list[dict]]:
    out = {}
    for c, name in enumerate(classes):
        m = y == c
        if not m.any():
            continue
        mean = pd.Series(attr[m].mean(axis=0), index=genes)
        top = mean.sort_values(ascending=False).head(k)
        out[name] = [{"gene": g, "mean_attribution": round(float(v), 5)} for g, v in top.items()]
    return out


def permutation_importance(predict_proba, x: np.ndarray, y: np.ndarray, genes: list[str],
                           candidates: list[str], repeats: int = 5, seed: int = 0) -> pd.DataFrame:
    """Drop in macro-F1 when one gene's values are shuffled across samples.

    Model-agnostic: needs only predictions. Shuffling breaks the gene's link to
    the label while keeping its distribution. Evaluated only for ``candidates``
    (5,000 genes x repeats would be too slow).
    """
    rng = np.random.default_rng(seed)
    base = f1_score(y, predict_proba(x).argmax(1), average="macro")
    col = {g: i for i, g in enumerate(genes)}
    rows = []
    for g in candidates:
        drops = []
        for _ in range(repeats):
            xp = x.copy()
            xp[:, col[g]] = rng.permutation(xp[:, col[g]])
            drops.append(base - f1_score(y, predict_proba(xp).argmax(1), average="macro"))
        rows.append({"gene": g, "f1_drop_mean": float(np.mean(drops)),
                     "f1_drop_std": float(np.std(drops))})
    return pd.DataFrame(rows).sort_values("f1_drop_mean", ascending=False)


def enrichment_of_nan_genes(ranked: list[str], nan_genes: set[str], all_genes: list[str],
                            top_k: int = 100) -> dict:
    """Are genes that had missing values over-represented among top-ranked genes?"""
    base_rate = len(nan_genes & set(all_genes)) / len(all_genes)
    top = ranked[:top_k]
    observed = sum(g in nan_genes for g in top) / top_k
    return {"top_k": top_k, "base_rate": round(base_rate, 4),
            "observed_rate_in_top_k": round(observed, 4),
            "enrichment_ratio": round(observed / base_rate, 3) if base_rate else None}
