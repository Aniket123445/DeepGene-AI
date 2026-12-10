"""Plot training vs validation curves (loss and accuracy per epoch)."""

from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def plot_history(history: dict, title: str, out: Path) -> None:
    fig, axes = plt.subplots(1, 2, figsize=(11, 4))
    epochs = range(1, len(history["loss"]) + 1)
    for ax, key, label in ((axes[0], "loss", "Loss"), (axes[1], "accuracy", "Accuracy")):
        ax.plot(epochs, history[key], label="train")
        ax.plot(epochs, history[f"val_{key}"], label="validation")
        ax.set_xlabel("epoch")
        ax.set_ylabel(label)
        ax.grid(alpha=0.3)
        ax.legend()
    best = history["val_loss"].index(min(history["val_loss"])) + 1
    for ax in axes:
        ax.axvline(best, color="grey", ls="--", lw=1)
    fig.suptitle(f"{title} (dashed line = best validation-loss epoch {best})")
    fig.tight_layout()
    fig.savefig(out, dpi=110)
    plt.close(fig)
