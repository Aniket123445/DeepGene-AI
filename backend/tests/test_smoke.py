"""Smoke tests: verify the environment and package are installed correctly.

A smoke test doesn't test logic, it answers "does the basic setup even work?"
"""

import numpy as np


def test_package_imports():
    import deepgene
    from deepgene import config

    assert deepgene.__version__ == "0.1.0"
    assert config.RANDOM_SEED == 42


def test_core_libraries_import():
    import fastapi  # noqa: F401
    import pandas  # noqa: F401
    import sklearn  # noqa: F401


def test_tensorflow_builds_and_runs_tiny_model():
    import tensorflow as tf

    tf.random.set_seed(0)
    model = tf.keras.Sequential(
        [
            tf.keras.Input(shape=(4,)),
            tf.keras.layers.Dense(8, activation="relu"),
            tf.keras.layers.Dense(3, activation="softmax"),
        ]
    )
    x = np.random.default_rng(0).normal(size=(5, 4)).astype("float32")
    probs = model.predict(x, verbose=0)

    assert probs.shape == (5, 3)
    # Softmax rows must sum to 1: a first glimpse of Phase 5 theory
    np.testing.assert_allclose(probs.sum(axis=1), 1.0, rtol=1e-5)
