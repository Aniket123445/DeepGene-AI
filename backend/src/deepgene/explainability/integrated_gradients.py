"""Integrated Gradients (IG): which input genes pushed the model toward a class?

Idea (Sundararajan et al., 2017): walk in a straight line from a *baseline*
input x' to the real input x, and accumulate the gradient of the class
probability along the way:

    IG_i(x) = (x_i - x'_i) * mean over a in (0,1] of  dF(x' + a(x - x')) / dx_i

* Baseline = all zeros. After standardisation (Phase 4), zero means "the average
  training tumour", so attributions answer: "compared with an average tumour,
  which genes made this sample look like class k?"
* **Completeness**: the attributions add up to F(x) - F(x'). This lets us
  check the implementation numerically (see tests).

IG uses only gradients, so it reuses exactly the backpropagation machinery from
Phase 5: here we differentiate w.r.t. the INPUT instead of the weights.
"""

from __future__ import annotations

import numpy as np
import tensorflow as tf


def integrated_gradients(
    model, x: np.ndarray, target: np.ndarray, steps: int = 32, batch: int = 16
) -> np.ndarray:
    """Return attributions with the same shape as x (n_samples, n_genes)."""
    x = np.asarray(x, dtype=np.float32)
    alphas = tf.reshape(tf.linspace(1.0 / steps, 1.0, steps), (steps, 1, 1))  # right Riemann
    out = np.zeros_like(x)
    for start in range(0, len(x), batch):
        xb = tf.constant(x[start:start + batch])  # (b, d)
        tb = tf.constant(target[start:start + batch], dtype=tf.int32)
        path = alphas * xb[None]  # (steps, b, d); baseline = 0
        flat = tf.reshape(path, (-1, x.shape[1]))
        with tf.GradientTape() as tape:
            tape.watch(flat)
            probs = model(flat, training=False)  # (steps*b, C)
            idx = tf.tile(tb, [steps])
            chosen = tf.gather(probs, idx, batch_dims=1)
        grads = tf.reshape(tape.gradient(chosen, flat), (steps, -1, x.shape[1]))
        out[start:start + batch] = (xb * tf.reduce_mean(grads, axis=0)).numpy()
    return out
