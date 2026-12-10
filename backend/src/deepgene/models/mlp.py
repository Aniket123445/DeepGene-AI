"""Multilayer Perceptron (MLP) for cancer-type classification.

Architecture (default config, k = 5000 input genes, C = 33 classes):

    input (5000)
      -> [Dense(512) -> BatchNorm -> ReLU -> Dropout(0.4)]
      -> [Dense(256) -> BatchNorm -> ReLU -> Dropout(0.4)]
      -> [Dense(128) -> BatchNorm -> ReLU -> Dropout(0.3)]
      -> Dense(33) -> Softmax          (one probability per cancer type)

In Andrew Ng's notation, each hidden block l computes
    Z[l] = W[l] · A[l-1]                (linear step; bias omitted, see below)
    Z~[l] = gamma[l] * norm(Z[l]) + beta[l]   (BatchNorm)
    A[l] = ReLU(Z~[l]) = max(0, Z~[l])  (non-linearity)
and randomly zeroes a fraction of A[l] during training (Dropout).

Why no bias in hidden Dense layers: BatchNorm subtracts the batch mean, which
cancels any constant bias b[l]; BatchNorm's own beta[l] plays that role.

See docs/neural_network_theory.md for the full explanation.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from pathlib import Path

import keras
import yaml
from keras import layers, regularizers


@dataclass
class MLPConfig:
    hidden_units: list[int] = field(default_factory=lambda: [512, 256, 128])
    dropout: list[float] = field(default_factory=lambda: [0.4, 0.4, 0.3])
    l2: float = 1e-4
    batch_norm: bool = True
    learning_rate: float = 1e-3

    def __post_init__(self) -> None:
        if len(self.hidden_units) != len(self.dropout):
            raise ValueError("hidden_units and dropout must have the same length")
        if not all(0.0 <= d < 1.0 for d in self.dropout):
            raise ValueError("dropout rates must be in [0, 1)")
        if any(u <= 0 for u in self.hidden_units):
            raise ValueError("hidden_units must be positive")

    @classmethod
    def from_yaml(cls, path: str | Path) -> MLPConfig:
        data = yaml.safe_load(Path(path).read_text()) or {}
        return cls(**data.get("model", {}))

    def to_dict(self) -> dict:
        return asdict(self)


def build_mlp(n_features: int, n_classes: int, cfg: MLPConfig | None = None) -> keras.Model:
    """Build and compile the MLP. Returns a ready-to-train Keras model."""
    cfg = cfg or MLPConfig()
    reg = regularizers.L2(cfg.l2) if cfg.l2 > 0 else None

    inputs = keras.Input(shape=(n_features,), name="genes")
    x = inputs
    for i, (units, rate) in enumerate(zip(cfg.hidden_units, cfg.dropout, strict=True), start=1):
        x = layers.Dense(
            units,
            use_bias=not cfg.batch_norm,
            kernel_initializer="he_normal",  # suited to ReLU (keeps activations' variance stable)
            kernel_regularizer=reg,
            name=f"dense_{i}",
        )(x)
        if cfg.batch_norm:
            x = layers.BatchNormalization(name=f"batchnorm_{i}")(x)
        x = layers.Activation("relu", name=f"relu_{i}")(x)
        if rate > 0:
            x = layers.Dropout(rate, name=f"dropout_{i}")(x)

    outputs = layers.Dense(n_classes, activation="softmax", name="probabilities")(x)
    model = keras.Model(inputs, outputs, name="deepgene_mlp")

    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=cfg.learning_rate),
        # Labels are integers 0..C-1, so we use the "sparse" form of cross-entropy.
        loss=keras.losses.SparseCategoricalCrossentropy(),
        metrics=[keras.metrics.SparseCategoricalAccuracy(name="accuracy")],
    )
    return model


def expected_trainable_params(n_features: int, n_classes: int, cfg: MLPConfig) -> int:
    """Count trainable parameters by hand (used to check our understanding in tests)."""
    total, prev = 0, n_features
    for units in cfg.hidden_units:
        total += prev * units + (0 if cfg.batch_norm else units)  # W (+ b)
        total += 2 * units if cfg.batch_norm else 0  # gamma, beta
        prev = units
    return total + prev * n_classes + n_classes  # output W + b
