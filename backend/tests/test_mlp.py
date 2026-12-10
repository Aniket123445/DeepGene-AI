"""Tests for the MLP: structure, maths properties, and the ability to learn."""

from pathlib import Path

import keras
import numpy as np
import pytest

from deepgene.models.mlp import MLPConfig, build_mlp, expected_trainable_params

CONFIG = Path(__file__).resolve().parents[1] / "configs" / "mlp_baseline.yaml"


def _trainable(model) -> int:
    return int(sum(np.prod(w.shape) for w in model.trainable_weights))


def test_yaml_config_loads():
    cfg = MLPConfig.from_yaml(CONFIG)
    assert cfg.hidden_units == [512, 256, 128]
    assert cfg.dropout == [0.4, 0.4, 0.3]


def test_invalid_config_rejected():
    with pytest.raises(ValueError):
        MLPConfig(hidden_units=[64, 32], dropout=[0.1])
    with pytest.raises(ValueError):
        MLPConfig(hidden_units=[64], dropout=[1.0])


def test_real_size_param_count_matches_hand_calculation():
    """5000 genes, 33 classes: 2,729,889 trainable parameters (see theory doc)."""
    cfg = MLPConfig()
    model = build_mlp(5000, 33, cfg)
    assert _trainable(model) == expected_trainable_params(5000, 33, cfg) == 2_729_889
    assert model.output_shape == (None, 33)


def test_softmax_outputs_are_probabilities():
    model = build_mlp(20, 4, MLPConfig(hidden_units=[16, 8], dropout=[0.2, 0.2]))
    x = np.random.default_rng(0).normal(size=(10, 20)).astype("float32")
    p = model.predict(x, verbose=0)
    assert (p >= 0).all()
    np.testing.assert_allclose(p.sum(axis=1), 1.0, rtol=1e-5)


def test_inference_is_deterministic_dropout_off():
    """Dropout is only active during training; predictions must be repeatable."""
    model = build_mlp(20, 4, MLPConfig(hidden_units=[16], dropout=[0.5]))
    x = np.random.default_rng(1).normal(size=(8, 20)).astype("float32")
    np.testing.assert_array_equal(model.predict(x, verbose=0), model.predict(x, verbose=0))


def test_model_can_overfit_a_tiny_batch():
    """Classic sanity check: a correct network must memorise 32 random samples.

    If it can't, something is broken (wrong loss, labels, learning rate...).
    """
    keras.utils.set_random_seed(0)
    rng = np.random.default_rng(0)
    x = rng.normal(size=(32, 50)).astype("float32")
    y = rng.integers(0, 4, size=32)
    model = build_mlp(50, 4, MLPConfig(hidden_units=[64, 32], dropout=[0.0, 0.0], l2=0.0,
                                       learning_rate=1e-2))
    initial_loss = model.evaluate(x, y, verbose=0)[0]
    model.fit(x, y, epochs=150, batch_size=32, verbose=0)
    final_loss, final_acc = model.evaluate(x, y, verbose=0)

    assert final_loss < 0.1 * initial_loss
    assert final_acc == 1.0
