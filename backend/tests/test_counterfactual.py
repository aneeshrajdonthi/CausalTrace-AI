"""
Unit Tests for Counterfactual Optimization Engine
"""

import pytest
import numpy as np
from core.counterfactual import CounterfactualOptimizer
from core.synthetic_stream import IndustrialCausalSimulator, FEATURE_DEFINITIONS


def test_counterfactual_risk_reduction():
    """Test that counterfactual optimization brings high-risk sample into safe zone."""
    sim = IndustrialCausalSimulator(seed=77)
    X, risk, _, names = sim.generate_batch(n_samples=500)

    # Train a simple proxy surrogate risk predictor
    from sklearn.ensemble import GradientBoostingRegressor
    surrogate = GradientBoostingRegressor(n_estimators=50, random_state=42)
    surrogate.fit(X, risk)

    # Pick sample with highest risk
    high_risk_idx = int(np.argmax(risk))
    x_high = X[high_risk_idx]

    bounds = {k: (v["min"], v["max"]) for k, v in FEATURE_DEFINITIONS.items()}
    immutable = ["ambient_temp_c", "tool_wear_microns"]

    optimizer = CounterfactualOptimizer(
        predictor_fn=surrogate.predict,
        feature_names=names,
        feature_bounds=bounds,
        immutable_features=immutable
    )

    res = optimizer.optimize_intervention(x_high, target_risk=0.08)

    assert res["counterfactual_risk"] < res["original_risk"]
    assert res["counterfactual_risk"] <= 0.15
    assert res["feasibility_score"] > 0
    # Verify immutable features didn't change
    for name in immutable:
        idx = names.index(name)
        assert abs(res["counterfactual_vector"][name] - x_high[idx]) < 1e-3
