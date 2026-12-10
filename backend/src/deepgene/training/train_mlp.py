"""Train one MLP configuration with one random seed.

Callbacks (functions Keras calls at the end of every epoch):
* EarlyStopping(val_loss, patience 10, restore_best_weights): stop when the
  validation loss hasn't improved for 10 epochs and roll back to the best epoch.
  This is regularisation "in time": it stops before overfitting sets in.
* ReduceLROnPlateau(val_loss, factor 0.5, patience 4): halve the learning rate
  when progress stalls, so Adam can take finer steps near a minimum.
* ModelCheckpoint(save_best_only): keep the best model on disk.

Class weights (computed from TRAIN labels only) make mistakes on rare cancer
types cost more in the loss, so the network can't ignore them.
"""

from __future__ import annotations

import time
from pathlib import Path

import keras
import numpy as np
from sklearn.utils.class_weight import compute_class_weight

from deepgene.evaluation.metrics import compute_metrics
from deepgene.models.mlp import MLPConfig, build_mlp
from deepgene.training.data import Splits


def train_mlp(
    data: Splits,
    cfg: MLPConfig,
    seed: int,
    checkpoint: Path,
    epochs: int = 100,
    batch_size: int = 64,
    use_class_weights: bool = True,
) -> dict:
    keras.utils.set_random_seed(seed)  # seeds Python, NumPy and TensorFlow together
    model = build_mlp(data.n_features, data.n_classes, cfg)

    class_weight = None
    if use_class_weights:
        classes = np.arange(data.n_classes)
        w = compute_class_weight("balanced", classes=classes, y=data.y_train)
        class_weight = dict(zip(classes.tolist(), w.tolist(), strict=True))

    checkpoint.parent.mkdir(parents=True, exist_ok=True)
    callbacks = [
        keras.callbacks.EarlyStopping(monitor="val_loss", patience=10,
                                      restore_best_weights=True),
        keras.callbacks.ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=4,
                                          min_lr=1e-6),
        keras.callbacks.ModelCheckpoint(checkpoint, monitor="val_loss", save_best_only=True),
    ]

    t0 = time.time()
    hist = model.fit(
        data.x_train, data.y_train,
        validation_data=(data.x_val, data.y_val),
        epochs=epochs, batch_size=batch_size,
        class_weight=class_weight, callbacks=callbacks, verbose=2,
    )
    seconds = time.time() - t0
    history = {k: [float(v) for v in vals] for k, vals in hist.history.items()}

    return {
        "model": model,
        "history": history,
        "epochs_run": len(history["loss"]),
        "best_epoch": int(np.argmin(history["val_loss"])) + 1,
        "train_seconds": round(seconds, 1),
        "n_params": int(model.count_params()),
        "train_metrics": compute_metrics(data.y_train, model.predict(data.x_train, verbose=0)),
        "val_metrics": compute_metrics(data.y_val, model.predict(data.x_val, verbose=0)),
    }
