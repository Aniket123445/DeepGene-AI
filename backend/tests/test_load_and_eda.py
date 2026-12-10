"""Tests on a tiny synthetic dataset that mimics the real Xena file layout."""

import gzip

import numpy as np
import pandas as pd
import pytest

from deepgene.data.load import load_expression, load_phenotype
from deepgene.evaluation import eda


@pytest.fixture
def tiny_files(tmp_path):
    samples = ["TCGA-AA-0001-01", "TCGA-AA-0001-11", "TCGA-BB-0002-01", "TCGA-CC-0003-01"]
    expr_txt = "sample\t" + "\t".join(samples) + "\n"
    expr_txt += "GENE1\t1.0\t2.0\t3.0\t4.0\n"
    expr_txt += "GENE2\t0.5\tNA\t0.5\t0.5\n"
    expr_path = tmp_path / "expr.xena.gz"
    with gzip.open(expr_path, "wt") as f:
        f.write(expr_txt)

    pheno_txt = "sample\tsample_type_id\tsample_type\t_primary_disease\n"
    pheno_txt += "TCGA-AA-0001-01\t1\tPrimary Tumor\tlung adenocarcinoma\n"
    pheno_txt += "TCGA-AA-0001-11\t11\tSolid Tissue Normal\tlung adenocarcinoma\n"
    pheno_txt += "TCGA-BB-0002-01\t1\tPrimary Tumor\tbreast invasive carcinoma\n"
    pheno_txt += "TCGA-CC-0003-01\t1\tPrimary Tumor\tbreast invasive carcinoma\n"
    pheno_path = tmp_path / "pheno.tsv.gz"
    with gzip.open(pheno_path, "wt") as f:
        f.write(pheno_txt)
    return expr_path, pheno_path


def test_load_expression_transposes_to_samples_by_genes(tiny_files):
    expr = load_expression(tiny_files[0])
    assert expr.shape == (4, 2)
    assert list(expr.columns) == ["GENE1", "GENE2"]
    assert expr.dtypes.unique().tolist() == [np.dtype("float32")]
    assert np.isnan(expr.loc["TCGA-AA-0001-11", "GENE2"])


def test_summary_counts(tiny_files):
    expr = load_expression(tiny_files[0])
    pheno = load_phenotype(tiny_files[1])
    meta = eda.join_labels(expr, pheno)
    s = eda.summarise(expr, pheno, meta)

    assert s["expression"]["n_samples"] == 4
    assert s["missing"]["genes_with_any_nan"] == 1
    assert s["sample_types"] == {"01": 3, "11": 1}
    assert s["primary_tumour"]["n_patients"] == 3
    assert s["primary_tumour"]["class_counts_one_per_patient"] == {
        "breast invasive carcinoma": 2,
        "lung adenocarcinoma": 1,
    }
    assert isinstance(pd.Series(s["primary_tumour"]["class_counts_one_per_patient"]).sum(),
                      np.integer)
