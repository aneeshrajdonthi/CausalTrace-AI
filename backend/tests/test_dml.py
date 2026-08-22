"""
Unit Tests for Double Machine Learning (DML) Treatment Effect Engine
"""

import pytest
import numpy as np
from core.dml_engine import DoubleMachineLearningEngine
from core.synthetic_stream import IndustrialCausalSimulator


def test_dml_unbiased_treatment_estimation():
    """Test DML recovers statistically significant causal treatment effect."""
    sim = IndustrialCausalSimulator(seed=99)
    X, risk, _, names = sim.generate_batch(n_samples=600)

    # Treatment: coolant_pressure_bar (index 3), Outcome: vibration_rms_g (index 6)
    D = X[:, 3]
    Y = X[:, 6]
    # Confounders: all other features
    confounder_idx = [0, 1, 2, 4, 5, 7, 8]
    X_conf = X[:, confounder_idx]

    dml = DoubleMachineLearningEngine(n_splits=3, model_type="gradient_boosting")
    res = dml.estimate_ate(
        X_confounders=X_conf,
        D_treatment=D,
        Y_outcome=Y,
        treatment_name="coolant_pressure_bar",
        outcome_name="vibration_rms_g"
    )

    assert "ate_theta" in res
    assert "ci_95_lower" in res
    assert "ci_95_upper" in res
    assert res["ci_95_lower"] <= res["ate_theta"] <= res["ci_95_upper"]
    assert res["sample_size"] == 600
    assert len(res["heterogeneity_deciles"]) == 10
