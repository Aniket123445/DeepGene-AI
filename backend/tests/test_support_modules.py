"""Tests for download, plotting and data-loading helpers (raise coverage of real code)."""

import json

import numpy as np
import pandas as pd
import pytest

from deepgene.data.download import download, sha256_of
from deepgene.data.sources import ALL_SOURCES, DataSource
from deepgene.evaluation import eda_plots
from deepgene.explainability.importance import per_class_top
from deepgene.training.curves import plot_history
from deepgene.training.data import load_train_val


def test_sources_are_https_xena_files():
    assert {s.key for s in ALL_SOURCES} == {"expression", "phenotype"}
    assert all(s.url.startswith("https://") and s.filename.endswith(".gz") for s in ALL_SOURCES)


def test_download_writes_file_and_integrity_metadata(tmp_path):
    src_file = tmp_path / "remote.bin"
    src_file.write_bytes(b"gene expression bytes" * 1000)
    source = DataSource("test", "local.bin", src_file.as_uri(), "local test file")

    out = download(source, tmp_path / "raw")
    assert out.read_bytes() == src_file.read_bytes()
    meta = json.loads((tmp_path / "raw" / "local.bin.meta.json").read_text())
    assert meta["bytes"] == src_file.stat().st_size
    assert meta["sha256"] == sha256_of(src_file)
    assert not list((tmp_path / "raw").glob("*.part"))  # temp file cleaned up

    src_file.write_bytes(b"changed")
    assert download(source, tmp_path / "raw").read_bytes() != b"changed"  # cached, skipped


def test_download_fails_cleanly_for_missing_source(tmp_path):
    source = DataSource("x", "x.bin", (tmp_path / "nope.bin").as_uri(), "missing")
    with pytest.raises(OSError):
        download(source, tmp_path / "raw", retries=1)
    assert not (tmp_path / "raw" / "x.bin").exists()


def test_eda_plots_render(tmp_path):
    rng = np.random.default_rng(0)
    expr = pd.DataFrame(rng.normal(size=(30, 12)), columns=[f"G{i}" for i in range(12)],
                        index=[f"S{i}" for i in range(30)])
    expr.iloc[0, 0] = np.nan
    labels = pd.Series(np.repeat(["a", "b", "c"], 10), index=expr.index)
    eda_plots.class_distribution({"a": 10, "b": 10, "c": 10}, tmp_path / "c.png")
    eda_plots.value_distribution(expr, tmp_path / "v.png", n=100)
    eda_plots.missingness(expr, tmp_path / "m.png")
    eda_plots.pca_scatter(expr, labels, tmp_path / "p.png", top_genes=5)
    assert all((tmp_path / f).stat().st_size > 1000 for f in ["c.png", "v.png", "m.png", "p.png"])


def test_plot_history(tmp_path):
    h = {"loss": [1.0, 0.5, 0.4], "val_loss": [1.1, 0.6, 0.7],
         "accuracy": [0.5, 0.8, 0.9], "val_accuracy": [0.4, 0.7, 0.7]}
    plot_history(h, "test", tmp_path / "h.png")
    assert (tmp_path / "h.png").stat().st_size > 1000


def test_per_class_top_uses_signed_mean():
    attr = np.array([[1.0, -2.0], [1.0, -2.0], [-1.0, 3.0]])
    top = per_class_top(attr, np.array([0, 0, 1]), ["g1", "g2"], ["a", "b"], k=1)
    assert top["a"][0]["gene"] == "g1" and top["b"][0]["gene"] == "g2"


def test_load_train_val_never_loads_test(tmp_path):
    proc, art = tmp_path / "p", tmp_path / "a"
    proc.mkdir()
    art.mkdir()
    for name in ("train", "val"):
        np.save(proc / f"X_{name}.npy", np.zeros((4, 3), np.float32))
        np.save(proc / f"y_{name}.npy", np.array([0, 1, 0, 1]))
    (art / "label_classes.json").write_text(json.dumps(["a", "b"]))
    splits = load_train_val(proc, art)  # no X_test.npy exists, so loading it would fail
    assert splits.n_features == 3 and splits.n_classes == 2
