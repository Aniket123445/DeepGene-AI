"""Phase 7b: explain the MLP (Integrated Gradients, SHAP, permutation importance).

Usage (from backend/):  python scripts/explain.py
Writes results/explainability/.
"""

import json
import logging
import time

import joblib
import keras
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

from deepgene import config  # noqa: E402
from deepgene.explainability import importance as imp  # noqa: E402
from deepgene.explainability.integrated_gradients import integrated_gradients  # noqa: E402
from deepgene.models.baselines import make_baselines  # noqa: E402
from deepgene.preprocessing.pipeline import selected_genes  # noqa: E402

log = logging.getLogger("explain")
OUT = config.BACKEND_DIR.parent / "results" / "explainability"


def try_shap(model, x_bg, x_explain, target, genes) -> dict:
    """SHAP GradientExplainer on a subset; reports failure instead of crashing."""
    try:
        import shap

        t0 = time.time()
        explainer = shap.GradientExplainer(model, x_bg)
        values = explainer.shap_values(x_explain, nsamples=50)
        # Older SHAP returns a list (one array per class); newer returns (n, genes, classes).
        arr = np.stack(values, axis=-1) if isinstance(values, list) else np.asarray(values)
        chosen = arr[np.arange(len(x_explain)), :, target]
        ranking = pd.Series(np.abs(chosen).mean(0), index=genes).sort_values(ascending=False)
        return {"ok": True, "seconds": round(time.time() - t0, 1), "ranking": ranking,
                "shape": list(arr.shape)}
    except Exception as exc:  # noqa: BLE001 - we want to record any failure
        log.warning("SHAP failed: %r", exc)
        return {"ok": False, "error": repr(exc)}


def bar(series: pd.Series, title: str, out, xlabel: str) -> None:
    s = series.head(20)[::-1]
    fig, ax = plt.subplots(figsize=(7, 6))
    ax.barh(s.index, s.values, color="#3b6ea5")
    ax.set_xlabel(xlabel)
    ax.set_title(title)
    fig.tight_layout()
    fig.savefig(out, dpi=120)
    plt.close(fig)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    OUT.mkdir(parents=True, exist_ok=True)
    a = config.ARTIFACTS_DIR
    classes = json.loads((a / "label_classes.json").read_text())
    genes = selected_genes(joblib.load(a / "preprocessor.joblib"))
    nan_genes = set(json.loads((a / "genes_with_train_nans.json").read_text()))
    x_tr, y_tr = np.load(config.PROCESSED_DIR / "X_train.npy"), np.load(
        config.PROCESSED_DIR / "y_train.npy")
    x_te, y_te = np.load(config.PROCESSED_DIR / "X_test.npy"), np.load(
        config.PROCESSED_DIR / "y_test.npy")
    model = keras.saving.load_model(a / "model.keras")

    # Explain correctly classified test samples w.r.t. their true class.
    probs = model.predict(x_te, verbose=0)
    ok = probs.argmax(1) == y_te
    x_ok, y_ok = x_te[ok], y_te[ok]

    t0 = time.time()
    attr = integrated_gradients(model, x_ok, y_ok)
    ig_seconds = time.time() - t0
    # Completeness check: sum of attributions ~ F(x) - F(baseline)
    f_x = probs[ok][np.arange(len(y_ok)), y_ok]
    f_0 = model.predict(np.zeros((1, x_te.shape[1]), np.float32), verbose=0)[0][y_ok]
    completeness_err = float(np.median(np.abs(attr.sum(1) - (f_x - f_0))))

    ig_rank = imp.global_importance(attr, genes)
    ig_rank.to_csv(OUT / "global_importance_ig.csv", header=["mean_abs_attribution"])
    per_class = imp.per_class_top(attr, y_ok, genes, classes)
    (OUT / "per_class_top_genes.json").write_text(json.dumps(per_class, indent=2))
    bar(ig_rank, "Top 20 genes: Integrated Gradients (MLP)", OUT / "global_top20_ig.png",
        "mean |attribution| (probability units)")

    # Permutation importance on the top-50 IG genes (model-agnostic check).
    perm = imp.permutation_importance(lambda z: model.predict(z, verbose=0, batch_size=512),
                                      x_te, y_te, genes, ig_rank.index[:50].tolist(), repeats=3)
    perm.to_csv(OUT / "permutation_importance_top50.csv", index=False)

    # Compare with logistic regression coefficients.
    lr = make_baselines(seed=0)["logistic_regression"].fit(x_tr, y_tr)
    lr_rank = pd.Series(np.abs(lr.coef_).mean(0), index=genes).sort_values(ascending=False)

    # SHAP on a subset (expensive): 200 background train samples, 150 test samples.
    rng = np.random.default_rng(0)
    bg = x_tr[rng.choice(len(x_tr), 200, replace=False)]
    sub = rng.choice(len(x_ok), min(150, len(x_ok)), replace=False)
    shap_res = try_shap(model, bg, x_ok[sub], y_ok[sub], genes)

    def overlap(r1, r2, k=100):
        return round(len(set(r1.index[:k]) & set(r2.index[:k])) / k, 3)

    summary = {
        "n_explained_samples": int(ok.sum()),
        "ig_seconds": round(ig_seconds, 1),
        "ig_completeness_median_abs_error": completeness_err,
        "top20_ig": ig_rank.head(20).round(5).to_dict(),
        "top10_permutation": perm.head(10).round(5).to_dict(orient="records"),
        "permutation_genes_with_positive_drop": int((perm["f1_drop_mean"] > 0).sum()),
        "max_single_gene_f1_drop": float(perm["f1_drop_mean"].max()),
        "overlap_top100_ig_vs_logreg": overlap(ig_rank, lr_rank),
        "shap": {k: v for k, v in shap_res.items() if k != "ranking"},
        "nan_gene_enrichment_ig": imp.enrichment_of_nan_genes(
            ig_rank.index.tolist(), nan_genes, genes, 100),
        "nan_gene_enrichment_ig_top20": imp.enrichment_of_nan_genes(
            ig_rank.index.tolist(), nan_genes, genes, 20),
        "nan_gene_enrichment_logreg": imp.enrichment_of_nan_genes(
            lr_rank.index.tolist(), nan_genes, genes, 100),
    }
    if shap_res["ok"]:
        r = shap_res["ranking"]
        r.to_csv(OUT / "global_importance_shap_subset.csv", header=["mean_abs_shap"])
        bar(r, "Top 20 genes: SHAP (150 test samples)", OUT / "global_top20_shap.png",
            "mean |SHAP value|")
        summary["overlap_top100_ig_vs_shap"] = overlap(ig_rank, r)
        summary["top10_shap"] = r.head(10).round(5).to_dict()
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2))
    log.info("\n%s", json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
