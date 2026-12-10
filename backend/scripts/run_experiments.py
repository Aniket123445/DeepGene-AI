"""Phase 6: train every MLP configuration x seed, plus baselines; compare on VALIDATION.

Usage (from backend/):  python scripts/run_experiments.py [--quick]

Outputs (results/experiments/):
    runs.jsonl          every run: config, seed, git commit, metrics, history
    runs.csv            flat table of the same
    summary.csv / .md   mean +/- std per experiment, ranked by validation macro-F1
    curves/*.png        training curves (seed 0 of each MLP experiment)
And artifacts/model.keras + best_experiment.json for the best MLP (for Phase 7).
"""

import argparse
import json
import logging
import shutil
import time
from pathlib import Path

import pandas as pd
import yaml

from deepgene import config
from deepgene.evaluation.metrics import compute_metrics
from deepgene.models.baselines import make_baselines
from deepgene.models.mlp import MLPConfig
from deepgene.training.curves import plot_history
from deepgene.training.data import load_train_val
from deepgene.training.registry import Registry
from deepgene.training.train_mlp import train_mlp

log = logging.getLogger("experiments")


def summarise(df: pd.DataFrame) -> pd.DataFrame:
    metrics = ["val_macro_f1", "val_balanced_accuracy", "val_accuracy", "val_log_loss",
               "train_accuracy"]
    g = df.groupby(["kind", "experiment"])
    out = g[metrics].agg(["mean", "std"])
    out.columns = [f"{m}_{s}" for m, s in out.columns]
    out["n_runs"] = g.size()
    if "best_epoch" in df:
        out["mean_best_epoch"] = g["best_epoch"].mean()
    out["mean_seconds"] = g["seconds"].mean()
    return out.sort_values("val_macro_f1_mean", ascending=False).reset_index()


def to_markdown(s: pd.DataFrame) -> str:
    lines = ["| Rank | Model | Type | Val macro-F1 | Val bal. acc. | Val accuracy | "
             "Train accuracy | Val log loss | Runs | Best epoch | Seconds/run |",
             "|---|---|---|---|---|---|---|---|---|---|---|"]

    def pm(row, m):
        std = row[f"{m}_std"]
        return f"{row[f'{m}_mean']:.4f}" + ("" if pd.isna(std) else f" ± {std:.4f}")

    for i, r in s.iterrows():
        be = "" if pd.isna(r.get("mean_best_epoch")) else f"{r['mean_best_epoch']:.0f}"
        lines.append(
            f"| {i + 1} | {r['experiment']} | {r['kind']} | {pm(r, 'val_macro_f1')} | "
            f"{pm(r, 'val_balanced_accuracy')} | {pm(r, 'val_accuracy')} | "
            f"{pm(r, 'train_accuracy')} | {pm(r, 'val_log_loss')} | {int(r['n_runs'])} | "
            f"{be} | {r['mean_seconds']:.0f} |"
        )
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path,
                        default=config.BACKEND_DIR / "configs" / "experiments.yaml")
    parser.add_argument("--out", type=Path,
                        default=config.BACKEND_DIR.parent / "results" / "experiments")
    parser.add_argument("--quick", action="store_true", help="2 epochs, 1 seed (smoke test)")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    spec = yaml.safe_load(args.config.read_text())
    seeds = spec["seeds"][:1] if args.quick else spec["seeds"]
    epochs = 2 if args.quick else spec["epochs"]

    if args.out.exists():
        shutil.rmtree(args.out)
    (args.out / "curves").mkdir(parents=True)
    ckpt_dir = config.ARTIFACTS_DIR / "checkpoints"
    registry = Registry(args.out)
    data = load_train_val()
    log.info("Train %s, val %s, %d classes", data.x_train.shape, data.x_val.shape,
             data.n_classes)

    # ---- Neural networks ---------------------------------------------------
    for name, exp in spec["mlp"].items():
        cfg = MLPConfig(**exp["model"])
        for seed in seeds:
            log.info("MLP %s seed %d", name, seed)
            res = train_mlp(data, cfg, seed, ckpt_dir / f"{name}_s{seed}.keras", epochs=epochs,
                            batch_size=spec["batch_size"],
                            use_class_weights=exp.get("class_weights", True))
            if seed == seeds[0]:
                plot_history(res["history"], f"MLP {name}", args.out / "curves" / f"{name}.png")
            registry.log({
                "kind": "mlp", "experiment": name, "seed": seed, "config": cfg.to_dict(),
                "class_weights": exp.get("class_weights", True),
                "epochs_run": res["epochs_run"], "best_epoch": res["best_epoch"],
                "seconds": res["train_seconds"], "n_params": res["n_params"],
                "train_metrics": res["train_metrics"], "val_metrics": res["val_metrics"],
                "history": res["history"],
            })
            log.info("  val %s", res["val_metrics"])

    # ---- Baselines (same features, same split) ------------------------------
    for name, model in make_baselines(seed=seeds[0]).items():
        if name not in spec["baselines"]:
            continue
        log.info("Baseline %s", name)
        t0 = time.time()
        model.fit(data.x_train, data.y_train)
        seconds = round(time.time() - t0, 1)
        registry.log({
            "kind": "baseline", "experiment": name, "seed": seeds[0], "seconds": seconds,
            "train_metrics": compute_metrics(data.y_train, model.predict_proba(data.x_train)),
            "val_metrics": compute_metrics(data.y_val, model.predict_proba(data.x_val)),
        })

    # ---- Compare -----------------------------------------------------------
    table = registry.table()
    table.to_csv(args.out / "runs.csv", index=False)
    summary = summarise(table)
    summary.to_csv(args.out / "summary.csv", index=False)
    (args.out / "summary.md").write_text(to_markdown(summary))
    log.info("\n%s", to_markdown(summary))

    best = summary[summary["kind"] == "mlp"].iloc[0]["experiment"]
    runs = table[(table["kind"] == "mlp") & (table["experiment"] == best)]
    best_seed = int(runs.sort_values("val_macro_f1", ascending=False).iloc[0]["seed"])
    shutil.copy(ckpt_dir / f"{best}_s{best_seed}.keras", config.ARTIFACTS_DIR / "model.keras")
    meta = {"experiment": best, "seed": best_seed, "config": spec["mlp"][best]}
    (config.ARTIFACTS_DIR / "best_experiment.json").write_text(json.dumps(meta, indent=2))
    (args.out / "best_experiment.json").write_text(json.dumps(meta, indent=2))
    log.info("Best MLP: %s (seed %d)", best, best_seed)


if __name__ == "__main__":
    main()
