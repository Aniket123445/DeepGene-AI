"""Deterministic cleaning: rules that do NOT learn anything from the data.

Everything here is a fixed rule (e.g. "keep primary tumours"), so it can be
applied to the whole dataset before splitting without leaking information.
Anything that *learns* from data values (medians, variances, gene rankings,
means/stds) lives in ``pipeline.py`` and is fitted on the training split only.
"""

from __future__ import annotations

import logging

import pandas as pd

from deepgene.data import tcga

logger = logging.getLogger(__name__)


def merge_duplicate_genes(expr: pd.DataFrame) -> pd.DataFrame:
    """Average columns that share a gene symbol (e.g. SLC35E2 appears twice).

    Averaging is per-sample (row-wise), so it uses no information from other
    samples and is leakage-free.
    """
    dup = expr.columns[expr.columns.duplicated()].unique()
    if len(dup) == 0:
        return expr
    logger.info("Merging duplicated gene symbols by averaging: %s", list(dup))
    merged = expr.T.groupby(level=0, sort=False).mean().T
    return merged.astype("float32")


def build_cohort(
    expr: pd.DataFrame, meta: pd.DataFrame
) -> tuple[pd.DataFrame, pd.Series, pd.Series]:
    """Return (X, y, patient) for labelled primary tumours, one per patient."""
    keep = meta["primary_tumour"] & meta["label"].notna()
    meta = meta[keep]
    before = len(meta)
    meta = meta[~meta["patient"].duplicated(keep="first")]
    if len(meta) != before:
        logger.info("Dropped %d extra samples from repeated patients", before - len(meta))

    x = merge_duplicate_genes(expr.loc[meta.index])
    y = meta["label"].astype(str)
    patient = meta["patient"]
    assert not patient.duplicated().any(), "one sample per patient expected"
    assert all(tcga.is_primary_tumour(s) for s in x.index)
    return x, y, patient
