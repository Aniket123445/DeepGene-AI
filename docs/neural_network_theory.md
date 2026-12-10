# How DeepGene's neural network learns

Written for Phase 5. Notation follows Andrew Ng's *Deep Learning Specialization*.
Code: `backend/src/deepgene/models/mlp.py`, config `backend/configs/mlp_baseline.yaml`.

## 1. The task as maths
Each tumour sample is a vector **x** ∈ ℝ⁵⁰⁰⁰ (the 5,000 standardised genes from Phase 4).
The label is one of C = 33 cancer types. We want a function f(**x**) that outputs
33 probabilities, one per type, summing to 1.

## 2. Forward propagation
For hidden layer l = 1, 2, 3 (A⁰ = **x**):

| Step | Formula | Shape (layer 1) |
|---|---|---|
| Linear | Z[l] = W[l] A[l−1] | W[1]: 512 × 5000 |
| BatchNorm | Z̃[l] = γ[l] · (Z[l] − μ_batch) / √(σ²_batch + ε) + β[l] | γ, β: 512 |
| ReLU | A[l] = max(0, Z̃[l]) | 512 |
| Dropout (training only) | randomly set 40 % of A[l] to 0, scale the rest by 1/0.6 | 512 |

Output layer: Z[4] = W[4] A[3] + b[4] (33 numbers called *logits*), then
**softmax**: p_k = e^{z_k} / Σ_j e^{z_j}. Exponentials make every value positive and the
division makes them sum to 1, so the output is a probability distribution.

## 3. Why these activation functions
* **ReLU** (hidden layers): cheap, and its gradient is exactly 1 for positive inputs, so
  gradients don't shrink as they flow back through layers (unlike sigmoid/tanh, whose
  gradients are ≤ 0.25 / ≤ 1 and *vanish* in deep networks).
  Without any non-linearity, stacking layers would collapse into one linear function.
* **Softmax** (output): turns 33 scores into mutually exclusive class probabilities.

## 4. Loss function: categorical cross-entropy
For one sample with true class y: **L = −log(p_y)**.
* Confident and correct (p_y = 0.99) → L = 0.01.
* Confident and wrong (p_y = 0.01) → L = 4.6: heavily punished.
* Random guessing among 33 classes (p_y = 1/33) → L = log 33 ≈ 3.50. This is the loss
  we expect at the start of training; seeing it confirms the setup is sane.

The cost J is the average L over a mini-batch, plus the L2 penalty (§7).

## 5. Backpropagation: computing gradients
Training needs ∂J/∂W for every weight: "if I nudge this weight, how does the loss change?"
Backpropagation applies the chain rule from the output backwards:

* Softmax + cross-entropy has a beautifully simple gradient: **dZ[4] = p − y_onehot**.
  (Predicted probability minus truth: the error signal.)
* dW[4] = dZ[4] A[3]ᵀ / m, then dA[3] = W[4]ᵀ dZ[4]
* Through ReLU: dZ = dA ⊙ (Z̃ > 0) (gradient passes only where the unit was active).
* Repeat layer by layer to W[1].

TensorFlow does this automatically (*automatic differentiation* via `GradientTape`),
but it is exactly the computation you implemented by hand in the course.

## 6. Gradient descent and Adam
Plain gradient descent: **W := W − α · dW**, where α is the **learning rate**.
* α too large → loss oscillates or explodes. α too small → painfully slow.
* **Mini-batch** gradient descent computes dW on e.g. 64 samples at a time: noisy but
  fast, and the noise even helps escape poor regions.

**Adam** (our optimiser, α = 0.001) improves on this with two running averages:
* v = β₁ v + (1 − β₁) dW → *momentum*: smooths the direction (β₁ = 0.9).
* s = β₂ s + (1 − β₂) dW² → per-weight scale: weights with large, noisy gradients take
  smaller steps (β₂ = 0.999).
* Update: W := W − α · v̂ / (√ŝ + ε) (v̂, ŝ are bias-corrected).

Phase 6 adds a **learning-rate schedule**: when validation loss stops improving, α is
halved so the model can settle into a better minimum.

## 7. Regularisation: fighting overfitting
We have **6,911 training samples but 2.7 million parameters**. Such a model can simply
memorise the training set. Our defences:

| Technique | How it works | Where |
|---|---|---|
| **L2 weight decay** (λ = 10⁻⁴) | adds λ Σ W² to the cost, pulling weights toward 0 → smoother functions | all hidden Dense layers |
| **Dropout** (0.4 / 0.4 / 0.3) | randomly removes neurons each step, so no neuron can rely on specific others; like training an ensemble | after each hidden block |
| **BatchNorm** | normalises each layer's inputs per mini-batch → stable, faster training; mild regularising noise | each hidden block |
| **Early stopping** (Phase 6) | stop when validation loss stops improving; keep the best weights | training loop |
| **Feature selection** (Phase 4) | 5,000 instead of 20,530 inputs → 4× fewer first-layer weights | preprocessing |

## 8. Design details worth knowing
* **No bias in hidden Dense layers**: BatchNorm subtracts the mean, cancelling any bias;
  β[l] replaces it. Saves parameters and avoids redundancy.
* **He initialisation**: weights start ~ N(0, 2/n_in), which keeps activation variance
  stable through ReLU layers (Ng, Course 2). Bad initialisation → vanishing/exploding signals.
* **Train vs inference mode**: Dropout is switched off and BatchNorm uses its stored running
  averages at prediction time, so the same input always gives the same output (tested).

## 9. Parameter count (checked by a unit test)
| Layer | Calculation | Trainable params |
|---|---|---|
| dense_1 | 5000 × 512 | 2,560,000 |
| batchnorm_1 | 2 × 512 (γ, β) | 1,024 |
| dense_2 | 512 × 256 | 131,072 |
| batchnorm_2 | 2 × 256 | 512 |
| dense_3 | 256 × 128 | 32,768 |
| batchnorm_3 | 2 × 128 | 256 |
| probabilities | 128 × 33 + 33 | 4,257 |
| **Total** | | **2,729,889** |

(BatchNorm also stores 1,792 non-trainable running means/variances.) 94 % of the parameters
sit in the first layer, which is why the number of input genes matters so much.

## 10. Sanity check: can it learn at all?
`tests/test_mlp.py::test_model_can_overfit_a_tiny_batch` trains on 32 random samples with
regularisation switched off. A correct network must reach 100 % training accuracy. This is
a standard debugging technique: if a model cannot overfit a tiny dataset, there is a bug.
It runs in CI on every push.

## 11. Underfitting vs overfitting (what to watch in Phase 6)
| Symptom | Diagnosis | Remedy |
|---|---|---|
| train and val accuracy both low | underfitting (high bias) | bigger network, train longer, less regularisation |
| train high, val much lower | overfitting (high variance) | more regularisation, fewer features, more data |
| both high and close | good generalisation | confirm once on the untouched test set |
