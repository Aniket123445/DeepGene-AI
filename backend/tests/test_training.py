"""Tests for metrics, the experiment registry, and the training loop."""

import numpy as np
import pytest

from deepgene.evaluation.metrics import compute_metrics
from deepgene.models.baselines import make_baselines
from deepgene.models.mlp import MLPConfig
from deepgene.training.data import Splits
from deepgene.training.registry import Registry
from deepgene.training.train_mlp import train_mlp


def test_metrics_perfect_and_imbalanced():
    y = np.array([0, 0, 0, 1])
    perfect = np.eye(2)[y]
    m = compute_metrics(y, perfect)
    assert m["accuracy"] == 1.0 and m["macro_f1"] == 1.0
    assert m["log_loss"] < 1e-5

    always_zero = np.tile([1.0, 0.0], (4, 1))
    m = compute_metrics(y, always_zero)
    assert m["accuracy"] == 0.75  # looks fine...
    assert m["balanced_accuracy"] == 0.5  # ...but the minority class is never found
    assert m["macro_f1"] == pytest.approx((6 / 7) / 2)


def test_registry_roundtrip(tmp_path):
    reg = Registry(tmp_path)
    reg.log({"kind": "mlp", "experiment": "a", "seed": 0, "val_metrics": {"macro_f1": 0.5}})
    reg.log({"kind": "mlp", "experiment": "a", "seed": 1, "val_metrics": {"macro_f1": 0.7}})
    t = reg.table()
    assert len(t) == 2
    assert t["val_macro_f1"].mean() == pytest.approx(0.6)
    assert {"timestamp", "git_commit"} <= set(t.columns)


def _separable(seed=0, n=240, d=20, c=3):
    rng = np.random.default_rng(seed)
    y = rng.integers(0, c, size=n)
    x = rng.normal(size=(n, d)).astype("float32")
    x[:, 0] += y * 6.0  # well-separated classes: a working model must exceed 80 %
    return x, y


def test_train_mlp_learns_and_reports(tmp_path):
    x, y = _separable()
    data = Splits(x[:180], y[:180], x[180:], y[180:], classes=["a", "b", "c"])
    cfg = MLPConfig(hidden_units=[16], dropout=[0.1], learning_rate=1e-2)
    # batch_size=16 -> 12 steps/epoch. BatchNorm's running mean/variance (used at
    # prediction time) update once per step with momentum 0.99, so they need a few
    # hundred steps to converge. With only 3 steps/epoch they would still be near
    # their initial values and validation accuracy would look poor.
    res = train_mlp(data, cfg, seed=0, checkpoint=tmp_path / "m.keras", epochs=30,
                    batch_size=16)
    assert (tmp_path / "m.keras").exists()
    assert res["val_metrics"]["accuracy"] > 0.8
    assert 1 <= res["best_epoch"] <= res["epochs_run"]
    assert {"loss", "val_loss", "accuracy", "val_accuracy"} <= set(res["history"])


def test_baselines_fit_and_predict_probabilities():
    x, y = _separable()
    for name, model in make_baselines(seed=0).items():
        model.fit(x, y)
        p = model.predict_proba(x)
        assert p.shape == (len(x), 3), name
        np.testing.assert_allclose(p.sum(axis=1), 1.0, rtol=1e-5)
