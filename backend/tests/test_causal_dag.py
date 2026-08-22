"""
Unit and Property-based Tests for Causal DAG Discovery Engine
"""

import pytest
import numpy as np
from core.causal_dag import CausalDAGDiscovery
from core.synthetic_stream import IndustrialCausalSimulator


def test_dag_acyclicity_constraint():
    """Test that NOTEARS discovers a strictly acyclic graph (h(W) ~ 0)."""
    sim = IndustrialCausalSimulator(seed=123)
    X, _, _, names = sim.generate_batch(n_samples=500)

    discovery = CausalDAGDiscovery(lambda1=0.08, max_iter=80)
    res = discovery.fit(X, feature_names=names, threshold=0.10)

    assert res["is_valid_dag"] is True
    assert res["acyclicity_score_h"] < 1e-4
    assert len(res["nodes"]) == len(names)
    assert res["total_edges"] > 0


def test_dag_no_self_loops():
    """Test that adjacency matrix diagonal is strictly zero (no self-causation)."""
    sim = IndustrialCausalSimulator(seed=42)
    X, _, _, names = sim.generate_batch(n_samples=400)

    discovery = CausalDAGDiscovery(lambda1=0.10)
    res = discovery.fit(X, feature_names=names)

    adj = np.array(res["adjacency_matrix"])
    np.testing.assert_array_equal(np.diag(adj), np.zeros(len(names)))
