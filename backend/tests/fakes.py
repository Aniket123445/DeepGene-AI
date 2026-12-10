"""Synthetic data helpers shared by the API tests."""

import numpy as np

CLASSES = ["alpha cancer", "beta cancer", "gamma cancer"]
GENES = [f"G{i}" for i in range(30)]


def sample(cls: int, rng: np.random.Generator) -> dict[str, float]:
    """One synthetic tumour: gene G0 / G1 / G2 is strongly expressed for class 0 / 1 / 2."""
    v = rng.normal(5, 1, size=len(GENES))
    v[cls] += 6
    return {g: float(x) for g, x in zip(GENES, v, strict=True)}
