"""Phase 7a: ONE-TIME evaluation of the selected MLP on the untouched test set.

Usage (from backend/):  python scripts/evaluate.py

Compares against logistic regression (refitted on train, deterministic) and
writes results/evaluation/: metrics.json, classification_report.csv,
confusion_matrix.png, calibration.png.
"""

import json
import logging
from pathlib import Path

import joblib
import keras
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from sklearn.metrics import classification_report, confusion_matrix  # noqa: E402

from deepgene import config  # noqa: E402
from deepgene.evaluation import final  # noqa: E402
from deepgene.evaluation.metrics import compute_metrics  # noqa: E402
from deepgene.models.baselines import make_baselines  # noqa: E402
from deepgene.preprocessing.pipeline import selected_genes  # noqa: E402

log = logging.getLogger("evaluate")
OUT = config.BACKEND_DIR.parent / "results" / "evaluation"


def load(name: str) -> np.ndarray:
    return np.load(config.PROCESSED_DIR / name)


def check_artifact_consistency() -> bool:
    """The test arrays were rebuilt in this run; the model was trained in Phase 6.
    Both must come from an identical preprocessing pipeline (same genes, same order)."""
    rebuilt = config.ARTIFACTS_DIR / "rebuilt_preprocessor.joblib"
    trained = config.ARTIFACTS_DIR / "preprocessor.joblib"
    a, b = joblib.load(rebuilt), joblib.load(trained)
    same_genes = selected_genes(a) == selected_genes(b)
    same_scale = np.allclose(a.named_steps["scale"].mean_, b.named_steps["scale"].mean_)
    assert same_genes and same_scale, "rebuilt preprocessing differs from training run!"
    return True


def plot_confusion(cm: np.ndarray, classes: list[str], out: Path) -> None:
    norm = cm / cm.sum(axis=1, keepdims=True)
    fig, ax = plt.subplots(figsize=(14, 12))
    im = ax.imshow(norm, cmap="Blues", vmin=0, vmax=1)
    ax.set_xticks(range(len(classes)), classes, rotation=90, fontsize=7)
    ax.set_yticks(range(len(classes)), classes, fontsize=7)
    for i in range(len(classes)):
        for j in range(len(classes)):
            if cm[i, j]:
                ax.text(j, i, cm[i, j], ha="center", va="center", fontsize=6,
                        color="white" if norm[i, j] > 0.5 else "black")
    ax.set_xlabel("Predicted")
    ax.set_ylabel("True")
    ax.set_title("MLP confusion matrix on the TEST set (counts; colour = row-normalised)")
    fig.colorbar(im, fraction=0.03)
    fig.tight_layout()
    fig.savefig(out, dpi=120)
    plt.close(fig)


def plot_calibration(cal: dict, out: Path) -> None:
    bins = cal["bins"]
    fig, ax = plt.subplots(figsize=(5.5, 5))
    ax.plot([0, 1], [0, 1], "--", color="grey", label="perfect calibration")
    ax.plot([b["confidence"] for b in bins], [b["accuracy"] for b in bins], "o-",
            label=f"MLP (ECE = {cal['ece']:.3f})")
    ax.set_xlabel("Predicted confidence")
    ax.set_ylabel("Observed accuracy")
    ax.set_title("Reliability diagram (test set)")
    ax.legend()
    fig.tight_layout()
    fig.savefig(out, dpi=120)
    plt.close(fig)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    OUT.mkdir(parents=True, exist_ok=True)
    consistent = check_artifact_consistency()

    classes = json.loads((config.ARTIFACTS_DIR / "label_classes.json").read_text())
    x_tr, y_tr = load("X_train.npy"), load("y_train.npy")
    x_te, y_te = load("X_test.npy"), load("y_test.npy")

    model = keras.saving.load_model(config.ARTIFACTS_DIR / "model.keras")
    p_mlp = model.predict(x_te, verbose=0)
    lr = make_baselines(seed=0)["logistic_regression"].fit(x_tr, y_tr)
    p_lr = lr.predict_proba(x_te)
    pred_mlp, pred_lr = p_mlp.argmax(1), p_lr.argmax(1)

    cm = confusion_matrix(y_te, pred_mlp, labels=range(len(classes)))
    report = classification_report(y_te, pred_mlp, labels=range(len(classes)),
                                   target_names=classes, output_dict=True, zero_division=0)
    pd.DataFrame(report).T.round(4).to_csv(OUT / "classification_report.csv")
    cal = final.expected_calibration_error(y_te, p_mlp)

    per_class = pd.DataFrame(report).T.loc[classes]
    metrics = {
        "n_test": int(len(y_te)),
        "artifacts_consistent": consistent,
        "best_experiment": json.loads((config.ARTIFACTS_DIR / "best_experiment.json").read_text()),
        "mlp": {**compute_metrics(y_te, p_mlp), "macro_roc_auc": final.macro_roc_auc(y_te, p_mlp),
                "ece": cal["ece"]},
        "logistic_regression": {**compute_metrics(y_te, p_lr),
                                "macro_roc_auc": final.macro_roc_auc(y_te, p_lr),
                                "ece": final.expected_calibration_error(y_te, p_lr)["ece"]},
        "bootstrap_mlp_vs_lr": final.bootstrap_ci(y_te, pred_mlp, pred_lr),
        "bootstrap_lr": final.bootstrap_ci(y_te, pred_lr),
        "top_confusions": final.top_confusions(cm, classes),
        "worst_classes_by_f1": per_class.sort_values("f1-score").head(8)[
            ["precision", "recall", "f1-score", "support"]].round(4).to_dict(orient="index"),
        "classes_with_perfect_f1": int((per_class["f1-score"] == 1).sum()),
        "calibration_bins": cal["bins"],
        "classes": classes,
        "confusion_matrix": cm.tolist(),
        "per_class": per_class[["precision", "recall", "f1-score", "support"]]
        .round(4).rename(columns={"f1-score": "f1"}).to_dict(orient="index"),
    }
    (OUT / "metrics.json").write_text(json.dumps(metrics, indent=2))
    plot_confusion(cm, classes, OUT / "confusion_matrix.png")
    plot_calibration(cal, OUT / "calibration.png")
    log.info("\n%s", json.dumps({k: v for k, v in metrics.items()
                                 if k not in ("calibration_bins", "confusion_matrix", "per_class")},
                                indent=2))


if __name__ == "__main__":
    main()
