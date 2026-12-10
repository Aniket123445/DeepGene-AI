"""Classical baselines, trained on exactly the same features and split as the MLP.

A neural network is only interesting if it beats simpler models. If logistic
regression matches the MLP, that is a real (and reportable) finding.

* Dummy (most frequent): the floor; always predicts breast cancer.
* Logistic regression: a linear model with L2 regularisation; multinomial softmax,
  i.e. an MLP with ZERO hidden layers.
* k-nearest neighbours: classifies a tumour by the cancer types of the 15 most
  similar training tumours (cosine similarity of expression profiles). No training
  at all, so it shows how far "similar profiles -> same cancer" gets us.
  (A calibrated linear SVM was tried first but took 37 min on CI: 33 one-vs-rest
  fits x 4 calibration folds, so it was replaced.)
* Random forest: non-linear ensemble of decision trees, no gradient descent.
"""

from __future__ import annotations

from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import KNeighborsClassifier


def make_baselines(seed: int) -> dict:
    return {
        "dummy_most_frequent": DummyClassifier(strategy="most_frequent"),
        "logistic_regression": LogisticRegression(
            C=0.1, max_iter=2000, class_weight="balanced", random_state=seed
        ),
        "knn": KNeighborsClassifier(n_neighbors=15, metric="cosine", weights="distance",
                                    n_jobs=-1),
        "random_forest": RandomForestClassifier(
            n_estimators=500, class_weight="balanced_subsample", n_jobs=-1, random_state=seed
        ),
    }
