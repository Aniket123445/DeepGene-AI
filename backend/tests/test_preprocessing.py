"""Tests for Phase 4, especially the leakage guarantees."""

import numpy as np
import pandas as pd
import pytest

from deepgene.preprocessing.cleaning import build_cohort, merge_duplicate_genes
from deepgene.preprocessing.pipeline import make_preprocessor, selected_genes
from deepgene.preprocessing.splitting import stratified_split


def _synthetic(n_per_class=40, n_genes=30, seed=0):
    rng = np.random.default_rng(seed)
    classes = ["a", "b", "c"]
    y = np.repeat(classes, n_per_class)
    x = rng.normal(size=(len(y), n_genes)).astype("float32")
    x[:, 0] += np.array([{"a": 0, "b": 3, "c": 6}[c] for c in y])  # informative gene
    x[rng.random(x.shape) < 0.05] = np.nan  # 5 % missing values
    ids = [f"TCGA-XX-{i:04d}-01" for i in range(len(y))]
    genes = [f"G{i}" for i in range(n_genes)]
    return pd.DataFrame(x, index=ids, columns=genes), pd.Series(y, index=ids)


def test_merge_duplicate_genes_averages():
    df = pd.DataFrame([[1.0, 3.0, 5.0]], columns=["A", "B", "A"], dtype="float32")
    out = merge_duplicate_genes(df)
    assert list(out.columns) == ["A", "B"]
    assert out.loc[0, "A"] == 3.0


def test_build_cohort_keeps_primary_labelled_one_per_patient():
    expr = pd.DataFrame(
        np.ones((4, 2), dtype="float32"),
        index=["TCGA-AA-0001-01", "TCGA-AA-0001-11", "TCGA-BB-0002-06", "TCGA-CC-0003-01"],
        columns=["G1", "G2"],
    )
    meta = pd.DataFrame(
        {
            "patient": ["TCGA-AA-0001", "TCGA-AA-0001", "TCGA-BB-0002", "TCGA-CC-0003"],
            "primary_tumour": [True, False, False, True],
            "label": ["x", "x", "y", None],
        },
        index=expr.index,
    )
    x, y, patient = build_cohort(expr, meta)
    assert list(x.index) == ["TCGA-AA-0001-01"]


def test_split_is_stratified_disjoint_and_reproducible():
    x, y = _synthetic()
    patient = pd.Series([s[:12] for s in y.index], index=y.index)
    s1 = stratified_split(y, patient)
    s2 = stratified_split(y, patient)
    pd.testing.assert_series_equal(s1, s2)  # same seed -> same split
    assert set(s1.unique()) == {"train", "val", "test"}
    for part in ("val", "test"):
        assert set(y[s1 == part]) == {"a", "b", "c"}  # every class present


def test_pipeline_parameters_come_from_train_only():
    """LEAKAGE TEST: changing the test data must not change anything fitted."""
    x, y = _synthetic()
    train, test = x.iloc[::2], x.iloc[1::2]
    y_train = y.iloc[::2].map({"a": 0, "b": 1, "c": 2})

    pre = make_preprocessor(k_genes=5).fit(train, y_train)
    medians = pre.named_steps["impute"].statistics_.copy()
    np.testing.assert_allclose(medians, np.nanmedian(train.to_numpy(), axis=0), rtol=1e-6)

    # Transforming wildly different test data must not alter fitted parameters.
    pre.transform(test * 1000)
    np.testing.assert_array_equal(pre.named_steps["impute"].statistics_, medians)


def test_pipeline_output_shape_no_nans_and_informative_gene_selected():
    x, y = _synthetic()
    pre = make_preprocessor(k_genes=5).fit(x, y.map({"a": 0, "b": 1, "c": 2}))
    out = pre.transform(x)
    assert out.shape == (len(x), 5)
    assert not out.isna().any().any()
    assert "G0" in selected_genes(pre)
    assert out.mean().abs().max() == pytest.approx(0, abs=1e-5)
