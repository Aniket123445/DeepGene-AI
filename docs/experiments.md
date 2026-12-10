# Phase 6: Model training and experimentation

Run in the cloud by the **Train experiments** GitHub Actions workflow
([run 48489720128](https://github.com/Aniket123445/DeepGene-AI/actions/runs/48489720128)).
All numbers are on the **validation set** (1,482 samples). The test set has not been used.
Raw records: `results/experiments/runs.jsonl`; curves: `results/experiments/curves/`.

## Setup
* Input: 5,000 standardised genes (Phase 4), 33 classes, train = 6,911 samples.
* MLP: Adam, batch 64, ≤ 100 epochs, EarlyStopping (val loss, patience 10, restore best),
  ReduceLROnPlateau (×0.5, patience 4), checkpoint of best epoch, class weights from train.
* Every MLP configuration trained with **3 seeds** (0, 1, 2); reported as mean ± std.
* Baselines trained on identical features and split (single run).
* Primary metric: **macro-F1** (every cancer type weighted equally).

## Results (validation set)
| Rank | Model | Type | Val macro-F1 | Val bal. acc. | Val accuracy | Train accuracy | Val log loss | Runs | Best epoch | Seconds/run |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | low_lr | mlp | 0.9630 ± 0.0020 | 0.9700 ± 0.0017 | 0.9696 ± 0.0013 | 0.9990 ± 0.0003 | 0.1265 ± 0.0042 | 3 | 30 | 71 |
| 2 | baseline | mlp | 0.9617 ± 0.0005 | 0.9685 ± 0.0006 | 0.9690 ± 0.0013 | 0.9985 ± 0.0011 | 0.1473 ± 0.0042 | 3 | 37 | 83 |
| 3 | no_class_weights | mlp | 0.9617 ± 0.0068 | 0.9636 ± 0.0067 | 0.9701 ± 0.0040 | 0.9991 ± 0.0004 | 0.1474 ± 0.0049 | 3 | 39 | 86 |
| 4 | logistic_regression | baseline | 0.9617 | 0.9683 | 0.9683 | 1.0000 | 0.1165 | 1 |  | 14 |
| 5 | shallow | mlp | 0.9602 ± 0.0032 | 0.9648 ± 0.0057 | 0.9696 ± 0.0012 | 0.9989 ± 0.0007 | 0.1132 ± 0.0041 | 3 | 26 | 30 |
| 6 | wide | mlp | 0.9582 ± 0.0010 | 0.9645 ± 0.0053 | 0.9674 ± 0.0004 | 1.0000 ± 0.0001 | 0.1788 ± 0.0081 | 3 | 72 | 312 |
| 7 | no_regularisation | mlp | 0.9548 ± 0.0038 | 0.9635 ± 0.0016 | 0.9642 ± 0.0024 | 0.9952 ± 0.0030 | 0.1336 ± 0.0025 | 3 | 9 | 30 |
| 8 | random_forest | baseline | 0.9174 | 0.9220 | 0.9453 | 1.0000 | 0.2796 | 1 |  | 63 |
| 9 | knn | baseline | 0.9027 | 0.9079 | 0.9312 | 1.0000 | 0.3344 | 1 |  | 0 |
| 10 | dummy_most_frequent | baseline | 0.0061 | 0.0303 | 0.1113 | 0.1110 | 14.3236 | 1 |  | 0 |

## Interpretation
1. **The MLP and logistic regression perform about the same.** The best MLP (`low_lr`, 0.9630 ± 0.0020)
   is ahead of logistic regression (0.9617) by about one standard deviation of seed-to-seed
   variation. With a single validation split this is **not a meaningful difference**. After
   careful gene selection and scaling, the cancer types are largely *linearly separable*,
   so hidden layers add little. This is an honest, reportable finding, not a failure.
2. **Both clearly beat non-linear classical baselines:** random forest 0.917, k-NN 0.903.
   The dummy model (always "breast cancer") gets 11 % accuracy but macro-F1 0.006,
   showing why accuracy alone is misleading with imbalanced classes.
3. **Regularisation matters.** Without dropout/L2, the validation loss is noisy (spike at
   epoch 9), best epoch arrives at 6–14, and macro-F1 drops to 0.955. Training accuracy
   reaches 100 % while validation stalls: classic overfitting (high variance).
4. **Bigger is not better.** `wide` (1024-512-256, 3× slower) is slightly worse (0.958) and has
   the highest log loss: more capacity mostly means more ability to memorise.
5. **Lower learning rate (3·10⁻⁴)** gives the smoothest curves and the best mean macro-F1.
6. **Class weights** mainly reduce variance across seeds (± 0.0005–0.002 with, ± 0.0068 without)
   and slightly improve balanced accuracy, as intended for rare classes.
7. Every model has a **train/validation gap of about 3 points** (≈ 99.9 % vs ≈ 97 %), so some overfitting
   remains. The remaining ~3 % of errors are investigated per class in Phase 7.

## Reading the curves
Early in training, validation loss is *lower* than training loss. Dropout is active only
during training, so the training numbers are measured on a "handicapped" network. Training
loss also starts near 2.2 rather than log 33 ≈ 3.5 because it is averaged over the first epoch,
during which the model already improves a lot.

## Model selected for Phase 7
`low_lr`, seed 2 (highest single-run validation macro-F1, 0.9653). The model file is stored as
the `model-artifacts` workflow artifact (kept 90 days) and is not committed to git.
Logistic regression is carried forward to Phase 7 as the reference model for the final test.
