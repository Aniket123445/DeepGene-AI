"""Tests for final-evaluation statistics and explainability methods."""

import keras
import numpy as np
import pytest

from deepgene.evaluation import final
from deepgene.explainability import importance as imp
from deepgene.explainability.integrated_gradients import integrated_gradients
from deepgene.models.mlp import MLPConfig, build_mlp


def test_bootstrap_ci_contains_point_estimate_and_detects_better_model():
    rng = np.random.default_rng(0)
    y = rng.integers(0, 3, 500)
    good = np.where(rng.random(500) < 0.95, y, (y + 1) % 3)
    bad = np.where(rng.random(500) < 0.70, y, (y + 1) % 3)
    r = final.bootstrap_ci(y, good, bad, n_boot=200)
    assert r["ci_low"] <= r["macro_f1"] <= r["ci_high"]
    assert r["diff_ci_low"] > 0  # clearly better -> CI of the difference excludes 0
    assert r["p_a_not_better"] == 0.0


def test_ece_zero_for_perfectly_calibrated_confident_model():
    y = np.array([0, 1, 2, 1])
    assert final.expected_calibration_error(y, np.eye(3)[y])["ece"] == pytest.approx(0.0)
    overconfident = np.eye(3)[np.array([0, 1, 2, 0])]  # 100 % sure, 75 % right
    assert final.expected_calibration_error(y, overconfident)["ece"] == pytest.approx(0.25)


def test_top_confusions():
    cm = np.array([[5, 2, 0], [0, 5, 0], [1, 0, 5]])
    top = final.top_confusions(cm, ["a", "b", "c"], k=2)
    assert top[0] == {"true": "a", "predicted": "b", "count": 2}


def test_integrated_gradients_completeness():
    """Attributions must sum to F(x) - F(baseline): the defining property of IG."""
    keras.utils.set_random_seed(0)
    model = build_mlp(12, 3, MLPConfig(hidden_units=[16], dropout=[0.0]))
    x = np.random.default_rng(0).normal(size=(6, 12)).astype("float32")
    target = np.array([0, 1, 2, 0, 1, 2])
    attr = integrated_gradients(model, x, target, steps=256)
    fx = model.predict(x, verbose=0)[np.arange(6), target]
    f0 = model.predict(np.zeros((1, 12), np.float32), verbose=0)[0][target]
    np.testing.assert_allclose(attr.sum(axis=1), fx - f0, atol=5e-3)


def test_importance_and_permutation_find_the_informative_gene():
    rng = np.random.default_rng(0)
    y = rng.integers(0, 2, 300)
    x = rng.normal(size=(300, 5)).astype("float32")
    x[:, 2] += y * 4
    genes = ["g0", "g1", "g2", "g3", "g4"]

    def predict(z):  # a "model" that only looks at gene g2
        p1 = 1 / (1 + np.exp(-(z[:, 2] - 2)))
        return np.stack([1 - p1, p1], axis=1)

    perm = imp.permutation_importance(predict, x, y, genes, genes, repeats=3)
    assert perm.iloc[0]["gene"] == "g2"
    assert perm.set_index("gene").loc["g0", "f1_drop_mean"] == 0

    attr = np.zeros((4, 5))
    attr[:, 2] = 1.0
    assert imp.global_importance(attr, genes).index[0] == "g2"


def test_nan_enrichment():
    r = imp.enrichment_of_nan_genes(["a", "b", "c", "d"], {"a", "b"}, ["a", "b", "c", "d"], 2)
    assert r["base_rate"] == 0.5 and r["observed_rate_in_top_k"] == 1.0
    assert r["enrichment_ratio"] == 2.0
