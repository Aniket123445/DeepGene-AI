"""Export the trained model for in-browser inference (Phase 12).

GitHub Pages can only serve static files, so the website runs the network itself.
This script turns the Keras model + sklearn preprocessor into two files:

    meta.json    genes, training medians, scaler mean/scale, classes, layer shapes
    weights.bin  little-endian float32: for each layer, W (in x out, row-major) then b

BatchNorm is FOLDED into the preceding Dense layer. In inference mode BN is an affine
map per unit, so  BN(W x) = (gamma / sqrt(var + eps)) * (W x - mean) + beta
                          = W' x + b'
with  s = gamma / sqrt(var + eps),  W' = W * s,  b' = beta - mean * s.
The result is mathematically identical; this script proves it numerically before
writing anything, for predictions AND Integrated Gradients.

Usage (needs the trained artifacts):
    python scripts/export_web_model.py --out ../frontend/public/model
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import joblib
import keras
import numpy as np

from deepgene.config import ARTIFACTS_DIR, DISCLAIMER
from deepgene.explainability.integrated_gradients import integrated_gradients
from deepgene.preprocessing.pipeline import selected_genes


def fold_layers(model) -> list[dict]:
    """Return [{W, b, activation}] with BatchNorm folded into the Dense layers."""
    out, pending = [], None
    for layer in model.layers:
        name = layer.__class__.__name__
        if name == "Dense":
            if pending is not None:
                out.append(pending)
            w = layer.get_weights()
            pending = {"W": w[0].astype(np.float64),
                       "b": (w[1] if len(w) > 1 else np.zeros(w[0].shape[1])).astype(np.float64),
                       "activation": layer.get_config().get("activation", "linear")}
        elif name == "BatchNormalization":
            gamma, beta, mean, var = (a.astype(np.float64) for a in layer.get_weights())
            s = gamma / np.sqrt(var + layer.epsilon)
            pending["W"] = pending["W"] * s
            pending["b"] = (pending["b"] - mean) * s + beta
        elif name == "Activation":
            pending["activation"] = layer.get_config()["activation"]
        # InputLayer and Dropout (identity at inference) need nothing.
    out.append(pending)
    return out


def forward(layers, x):
    """Plain-NumPy network; returns probabilities and cached activations."""
    acts, h = [x], x
    for layer in layers:
        z = h @ layer["W"] + layer["b"]
        if layer["activation"] == "relu":
            h = np.maximum(z, 0)
        elif layer["activation"] == "softmax":
            e = np.exp(z - z.max(axis=-1, keepdims=True))
            h = e / e.sum(axis=-1, keepdims=True)
        else:
            raise ValueError(layer["activation"])
        acts.append(h)
    return h, acts


def numpy_ig(layers, x, target, steps=32):
    """Integrated Gradients with hand-written backprop (what the browser will do)."""
    total = np.zeros_like(x)
    for a in np.linspace(1.0 / steps, 1.0, steps):
        p, acts = forward(layers, a * x)
        g = -p * p[target]  # d p_t / d z  =  p_t (1[k=t] - p_k)
        g[target] += p[target]
        for li in range(len(layers) - 1, -1, -1):
            g = layers[li]["W"] @ g  # back through W
            if li > 0:
                g = g * (acts[li] > 0)  # through ReLU of the previous layer
        total += g
    return x * total / steps


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--artifacts", type=Path, default=ARTIFACTS_DIR)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()

    model = keras.saving.load_model(args.artifacts / "model.keras")
    pre = joblib.load(args.artifacts / "preprocessor.joblib")
    classes = json.loads((args.artifacts / "label_classes.json").read_text())
    examples = json.loads((args.artifacts / "examples.json").read_text())

    input_genes = [str(g) for g in pre.feature_names_in_]
    genes = selected_genes(pre)
    idx = [input_genes.index(g) for g in genes]
    medians = pre.named_steps["impute"].statistics_[idx]
    scaler = pre.named_steps["scale"]
    layers = fold_layers(model)

    # ---- Prove equivalence on every demo tumour before exporting anything.
    import pandas as pd
    frame = pd.DataFrame([{g: v for g, v in e["expression"].items() if g in set(input_genes)}
                          for e in examples], columns=input_genes, dtype="float32")
    x = pre.transform(frame).to_numpy(dtype=np.float64)
    x_manual = np.array([[e["expression"].get(g, m) for g, m in zip(genes, medians, strict=True)]
                         for e in examples])
    x_manual = (x_manual - scaler.mean_) / scaler.scale_
    keras_p = model(x.astype(np.float32), training=False).numpy()
    np_p, _ = forward(layers, x)
    prep_err = float(np.abs(x - x_manual).max())
    prob_err = float(np.abs(keras_p - np_p).max())
    targets = keras_p.argmax(1)
    tf_ig = integrated_gradients(model, x.astype(np.float32), targets)
    ig_err = max(float(np.abs(numpy_ig(layers, x[i], targets[i]) - tf_ig[i]).max()
                      / (np.abs(tf_ig[i]).max() + 1e-12)) for i in range(len(x)))
    print(f"preprocessing max |diff| = {prep_err:.2e}")
    print(f"probabilities max |diff| = {prob_err:.2e}")
    print(f"IG max relative |diff|   = {ig_err:.2e}")
    assert prep_err < 1e-4 and prob_err < 1e-5 and ig_err < 1e-3, "export does not match model"

    # ---- Write files.
    args.out.mkdir(parents=True, exist_ok=True)
    blob, layout, offset = bytearray(), [], 0
    for layer in layers:
        w = layer["W"].astype("<f4")
        b = layer["b"].astype("<f4")
        blob += w.tobytes() + b.tobytes()
        layout.append({"in": w.shape[0], "out": w.shape[1], "activation": layer["activation"],
                       "offset": offset})
        offset += w.size + b.size
    (args.out / "weights.bin").write_bytes(bytes(blob))
    meta = {
        "format": "deepgene-web-mlp/1",
        "classes": classes,
        "genes": genes,
        "medians": medians.astype(float).round(6).tolist(),
        "mean": scaler.mean_.astype(float).round(6).tolist(),
        "scale": scaler.scale_.astype(float).round(6).tolist(),
        "input_genes": input_genes,
        "layers": layout,
        "weights_sha256": hashlib.sha256(blob).hexdigest(),
        "max_missing_fraction": 0.2,
        "ig_steps": 32,
        "disclaimer": DISCLAIMER,
        "verification": {"prob_max_abs_diff": prob_err, "ig_max_rel_diff": ig_err,
                         "n_samples": len(x)},
    }
    (args.out / "meta.json").write_text(json.dumps(meta, separators=(",", ":")))
    print(f"wrote {args.out}: weights {len(blob) / 1e6:.1f} MB, {len(layers)} layers")


if __name__ == "__main__":
    main()
