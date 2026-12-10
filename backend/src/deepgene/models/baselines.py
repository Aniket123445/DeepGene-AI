"""Classical baselines, trained on exactly the same features and split as the MLP.

A neural network is only interesting if it beats simpler models. If logistic
regression matches the MLP, that is a real (and reportable) finding.

* Dummy (most frequent): the floor; always predicts breast cancer.
* Logistic regression: a linear model with L2 regularisation; multinomial softmax,
  i.e. an MLP with ZERO hidden layers.
* Linear SVM: strong classic choice for high-dimensional expression data;
  wrapped in calibration to output probabilities.
* Random forest: non-linear ensemble of decision trees, no gradient descent.
"""

from __future__ import annotations

from sklearn.calibration import CalibratedClassifierCV
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC


def make_baselines(seed: int) -> dict:
    return {
        "dummy_most_frequent": DummyClassifier(strategy="most_frequent"),
        "logistic_regression": LogisticRegression(
            C=0.1, max_iter=2000, class_weight="balanced", random_state=seed
        ),
        "linear_svm": CalibratedClassifierCV(
            LinearSVC(C=0.01, class_weight="balanced", random_state=seed, max_iter=5000),
            cv=3,
        ),
        "random_forest": RandomForestClassifier(
            n_estimators=500, class_weight="balanced_subsample", n_jobs=-1, random_state=seed
        ),
    }
