"""
Unit and Coverage Property Tests for Conformal Prediction
"""

import pytest
import numpy as np
from core.conformal_predictor import ConformalPredictor


def test_conformal_coverage_guarantee():
    """Verify empirical coverage meets or exceeds 1 - alpha on test split."""
    np.random.seed(42)
    n = 1000
    y_true = np.random.normal(50, 10, n)
    y_pred = y_true + np.random.normal(0, 3, n)

    # Split into calibration and test
    cal_true, test_true = y_true[:500], y_true[500:]
    cal_pred, test_pred = y_pred[:500], y_pred[500:]

    predictor = ConformalPredictor()
    radii = predictor.calibrate(cal_true, cal_pred, alpha_levels=[0.10, 0.05, 0.01])

    # Evaluate 95% coverage on test set
    res = predictor.predict_intervals(test_pred)
    intervals = res["intervals"]

    covered_count = 0
    for i, item in enumerate(intervals):
        if item["ci_95_lower"] <= test_true[i] <= item["ci_95_upper"]:
            covered_count += 1

    empirical_coverage = covered_count / len(test_true)
    # Empirical coverage should be approximately >= 93% (accounting for finite-sample variance)
    assert empirical_coverage >= 0.93
