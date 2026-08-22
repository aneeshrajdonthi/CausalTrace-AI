"""
Prescriptive Counterfactual Optimizer
Formulates counterfactual explanations as a constrained optimization problem:
min_{x*} ||f(x*) - y_target||^2 + lambda_dist * d_MAD(x*, x_orig) + lambda_sparse * ||x* - x_orig||_0
Subject to physical actionable bounds l_j <= x*_j <= u_j and immutable feature constraints.
"""

import numpy as np
from scipy.optimize import minimize
from typing import Dict, List, Tuple, Any, Optional


class CounterfactualOptimizer:
    """
    Prescriptive Root-Cause Counterfactual Optimizer.
    Finds minimal, actionable, physically feasible interventions on sensor controls
    to push high-risk industrial states into safe operating envelopes.
    """

    def __init__(
        self,
        predictor_fn,
        feature_names: List[str],
        feature_bounds: Dict[str, Tuple[float, float]],
        immutable_features: Optional[List[str]] = None,
        feature_mads: Optional[Dict[str, float]] = None
    ):
        self.predictor = predictor_fn
        self.feature_names = feature_names
        self.feature_bounds = feature_bounds
        self.immutable_features = set(immutable_features or [])
        self.d = len(feature_names)

        # Min and Max vectors for normalization to [0, 1]
        self.mins = np.array([feature_bounds.get(k, (-10.0, 10.0))[0] for k in feature_names])
        self.maxs = np.array([feature_bounds.get(k, (-10.0, 10.0))[1] for k in feature_names])
        self.ranges = np.maximum(self.maxs - self.mins, 1e-4)

        # Default MAD (Median Absolute Deviation) or standard scale
        self.mads = np.ones(self.d)
        if feature_mads:
            for i, name in enumerate(feature_names):
                self.mads[i] = max(feature_mads.get(name, 1.0), 1e-4)
        else:
            self.mads = self.ranges * 0.15

    def _normalize(self, x: np.ndarray) -> np.ndarray:
        return np.clip((x - self.mins) / self.ranges, 0.0, 1.0)

    def _unnormalize(self, u: np.ndarray) -> np.ndarray:
        return self.mins + u * self.ranges

    def optimize_intervention(
        self,
        x_orig: np.ndarray,
        target_risk: float = 0.05,
        lambda_dist: float = 0.15,
        lambda_sparse: float = 0.10,
        max_iter: int = 150
    ) -> Dict[str, Any]:
        """
        Finds the optimal counterfactual sample x* for instance x_orig.
        Uses derivative-free Powell / Coordinate optimization compatible with tree surrogates.
        """
        orig_risk = float(self.predictor(x_orig.reshape(1, -1))[0])

        # If already safe, return zero delta
        if orig_risk <= target_risk:
            return {
                "original_risk": round(orig_risk, 4),
                "target_risk": round(target_risk, 4),
                "counterfactual_risk": round(orig_risk, 4),
                "is_already_safe": True,
                "recommended_actions": [],
                "total_features_changed": 0,
                "feasibility_score": 100.0,
                "counterfactual_vector": {name: round(float(x_orig[i]), 3) for i, name in enumerate(self.feature_names)}
            }

        u_orig = self._normalize(x_orig)

        # Loss function
        def objective(u_candidate):
            # Clip bounds
            u_clamped = np.clip(u_candidate, 0.0, 1.0)
            # Enforce immutable
            for i, name in enumerate(self.feature_names):
                if name in self.immutable_features:
                    u_clamped[i] = u_orig[i]

            x_candidate = self._unnormalize(u_clamped)
            pred_risk = float(self.predictor(x_candidate.reshape(1, -1))[0])
            pred_loss = 25.0 * ((pred_risk - target_risk) ** 2)

            # Weighted L1 distance
            dist_loss = np.sum(np.abs(x_candidate - x_orig) / self.mads)

            # Sparse penalty
            sparse_loss = np.sum(np.arctan(4.0 * np.abs(u_clamped - u_orig)))

            return pred_loss + lambda_dist * dist_loss + lambda_sparse * sparse_loss

        # Initial point
        u0 = u_orig.copy()

        # Run derivative-free Powell optimization
        res = minimize(
            fun=objective,
            x0=u0,
            method='Powell',
            options={'maxiter': 60, 'ftol': 1e-4}
        )

        u_cf = np.clip(res.x, 0.0, 1.0)
        x_cf = self._unnormalize(u_cf)
        
        # Enforce exact immutable constraint
        for i, name in enumerate(self.feature_names):
            if name in self.immutable_features:
                x_cf[i] = x_orig[i]

        cf_risk = float(self.predictor(x_cf.reshape(1, -1))[0])

        # Generate structured operator actions
        actions = []
        features_changed = 0
        total_relative_effort = 0.0

        for i, name in enumerate(self.feature_names):
            diff = x_cf[i] - x_orig[i]
            if abs(diff) > 0.02 * self.ranges[i]:
                features_changed += 1
                pct_change = (diff / (abs(x_orig[i]) + 1e-6)) * 100.0
                effort = min(abs(diff) / self.mads[i], 5.0)
                total_relative_effort += effort
                
                direction = "INCREASE" if diff > 0 else "REDUCE"
                actions.append({
                    "feature": name,
                    "label": name.replace("_", " ").title(),
                    "current_val": round(float(x_orig[i]), 3),
                    "recommended_val": round(float(x_cf[i]), 3),
                    "delta": round(float(diff), 3),
                    "pct_change": round(float(pct_change), 1),
                    "direction": direction,
                    "effort_rating": "LOW" if effort < 1.0 else ("MEDIUM" if effort < 2.5 else "HIGH"),
                    "action_text": f"{direction} {name.replace('_', ' ')} from {x_orig[i]:.2f} to {x_cf[i]:.2f} ({pct_change:+.1f}%)"
                })

        actions.sort(key=lambda a: abs(a["delta"]), reverse=True)
        feasibility_score = max(0.0, min(100.0, 100.0 - total_relative_effort * 10.0))

        return {
            "original_risk": round(orig_risk, 4),
            "target_risk": round(target_risk, 4),
            "counterfactual_risk": round(cf_risk, 4),
            "risk_reduction_pct": round(max(0.0, (orig_risk - cf_risk) / (orig_risk + 1e-6) * 100.0), 1),
            "is_already_safe": False,
            "recommended_actions": actions,
            "total_features_changed": features_changed,
            "feasibility_score": round(feasibility_score, 1),
            "counterfactual_vector": {name: round(float(x_cf[i]), 3) for i, name in enumerate(self.feature_names)}
        }
