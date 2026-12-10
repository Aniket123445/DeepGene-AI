"""Exploratory data analysis (EDA) for the TCGA PANCAN data.

EDA answers "what does the data actually look like?" before any modelling.
Every number in the README must come from here, never from memory.

Note on leakage: EDA here is descriptive only. The PCA plot is fitted on all
samples purely for visualisation; NOTHING computed here is reused by the model.
All model preprocessing is fitted on the training split in Phase 4.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from deepgene.data import tcga

LABEL_COLUMN = "_primary_disease"


def join_labels(expr: pd.DataFrame, pheno: pd.DataFrame) -> pd.DataFrame:
    """Return per-sample metadata for samples present in the expression matrix."""
    meta = pd.DataFrame(index=expr.index)
    meta["patient"] = [tcga.patient_id(s) for s in meta.index]
    meta["type_code"] = [tcga.sample_type_code(s) for s in meta.index]
    meta["primary_tumour"] = [tcga.is_primary_tumour(s) for s in meta.index]
    meta["label"] = pheno[LABEL_COLUMN].reindex(meta.index) if LABEL_COLUMN in pheno else np.nan
    if "sample_type" in pheno:
        meta["sample_type"] = pheno["sample_type"].reindex(meta.index)
    return meta


def summarise(expr: pd.DataFrame, pheno: pd.DataFrame, meta: pd.DataFrame) -> dict:
    """Compute the key facts about the dataset as a JSON-serialisable dict."""
    values = expr.to_numpy()
    gene_ids = pd.Series(expr.columns).astype(str)
    nan_mask = np.isnan(values)
    finite = values[~nan_mask]

    gene_nan_frac = nan_mask.mean(axis=0)
    sample_nan_frac = nan_mask.mean(axis=1)

    primary = meta[meta["primary_tumour"] & meta["label"].notna()]
    patients_with_multi_primary = int((primary.groupby("patient").size() > 1).sum())
    class_counts = primary.drop_duplicates("patient")["label"].value_counts()

    return {
        "expression": {
            "n_samples": int(expr.shape[0]),
            "n_genes": int(expr.shape[1]),
            "duplicate_sample_ids": int(expr.index.duplicated().sum()),
            "duplicate_gene_ids": int(expr.columns.duplicated().sum()),
            "duplicated_gene_id_values": sorted(
                set(gene_ids[gene_ids.duplicated()])
            ),
            "example_gene_ids": [str(g) for g in expr.columns[:5]],
            "random_gene_ids": [
                str(g) for g in gene_ids.sample(15, random_state=0, replace=True)
            ],
            "gene_ids_containing_pipe": int(
                gene_ids.str.contains("|", regex=False).sum()
            ),
            "gene_ids_all_digits": int(gene_ids.str.fullmatch(r"\d+").sum()),
            "example_sample_ids": [str(s) for s in expr.index[:5]],
            "memory_mb_float32": round(values.nbytes / 1e6, 1),
        },
        "values": {
            "min": float(finite.min()),
            "max": float(finite.max()),
            "mean": float(finite.mean()),
            "median": float(np.median(finite)),
            "fraction_negative": float((finite < 0).mean()),
        },
        "missing": {
            "total_nan_fraction": float(nan_mask.mean()),
            "genes_with_any_nan": int((gene_nan_frac > 0).sum()),
            "genes_with_over_10pct_nan": int((gene_nan_frac > 0.10).sum()),
            "genes_all_nan": int((gene_nan_frac == 1).sum()),
            "samples_with_any_nan": int((sample_nan_frac > 0).sum()),
        },
        "variance": {
            "zero_variance_genes": int((np.nanvar(values, axis=0) == 0).sum()),
        },
        "phenotype": {
            "n_rows": int(pheno.shape[0]),
            "columns": [str(c) for c in pheno.columns],
            "expr_samples_without_label": int(meta["label"].isna().sum()),
        },
        "sample_types": {
            str(k): int(v) for k, v in meta["type_code"].value_counts().sort_index().items()
        },
        "primary_tumour": {
            "n_samples": int(primary.shape[0]),
            "n_patients": int(primary["patient"].nunique()),
            "patients_with_multiple_primary_samples": patients_with_multi_primary,
            "n_classes": int(class_counts.size),
            "class_counts_one_per_patient": {str(k): int(v) for k, v in class_counts.items()},
            "imbalance_ratio_max_over_min": float(class_counts.max() / class_counts.min())
            if class_counts.size
            else None,
        },
    }
