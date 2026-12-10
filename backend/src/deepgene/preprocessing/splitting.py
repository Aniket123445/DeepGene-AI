"""Stratified train / validation / test split.

* **Stratified**: every split keeps the same class proportions as the full
  dataset. With 33 imbalanced classes, a random split could leave a rare
  class (36 samples) almost absent from the test set.
* **Patient-safe**: our cohort has one sample per patient, so a sample-level
  split is automatically a patient-level split; we still assert it.
* **Fixed seed**: the same split every run, so experiments are comparable.

Roles:
    train       -> fit the model AND every preprocessing step
    validation  -> choose hyperparameters / early stopping
    test        -> touched ONCE, for the final report (Phase 7)
"""

from __future__ import annotations

import pandas as pd
from sklearn.model_selection import train_test_split

from deepgene.config import RANDOM_SEED


def stratified_split(
    y: pd.Series,
    patient: pd.Series,
    val_size: float = 0.15,
    test_size: float = 0.15,
    seed: int = RANDOM_SEED,
) -> pd.Series:
    """Return a Series (index = sample) with values 'train' / 'val' / 'test'."""
    idx = y.index.to_numpy()
    trainval, test = train_test_split(idx, test_size=test_size, stratify=y, random_state=seed)
    rel_val = val_size / (1 - test_size)
    train, val = train_test_split(
        trainval, test_size=rel_val, stratify=y.loc[trainval], random_state=seed
    )
    split = pd.Series("train", index=y.index, name="split")
    split.loc[val] = "val"
    split.loc[test] = "test"

    # Leakage guard: no patient may appear in two different splits.
    per_patient = pd.DataFrame({"patient": patient, "split": split}).groupby("patient")["split"]
    assert (per_patient.nunique() == 1).all(), "patient appears in more than one split"
    return split
