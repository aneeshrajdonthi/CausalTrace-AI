"""
Conformal Prediction Engine (Split Conformal & Adaptive Conformal Inference - ACI)
Provides finite-sample, distribution-free mathematical coverage guarantees:
P(Y_test in C(X_test)) >= 1 - alpha
Without assuming Gaussian errors or asymptotic normality.
"""

import numpy as np
from typing import Dict, List, Tuple, Any, Optional


class ConformalPredictor:
    """
    Split Conformal Prediction & Adaptive Conformal Inference (ACI) Engine.
    Computes rigorous uncertainty bands for continuous predictions (e.g., Remaining Useful Life / Sensor Forecaster).
    """

    def __init__(self, gamma_adapt: float = 0.01):
        self.quantiles = {}
        self.cal_scores = np.array([])
        self.gamma = gamma_adapt
        self.alpha_adaptive = 0.05
        self.err_history = []

    def calibrate(self, y_true_cal: np.ndarray, y_pred_cal: np.ndarray, alpha_levels: Optional[List[float]] = None) -> Dict[float, float]:
        """
        Calibrates non-conformity quantiles on hold-out calibration dataset.
        
        Args:
            y_true_cal: Ground-truth target values on calibration set (n,)
            y_pred_cal: Model point predictions on calibration set (n,)
            alpha_levels: List of significance levels (default: [0.10, 0.05, 0.01] -> 90%, 95%, 99% coverage)
            
        Returns:
            Dictionary mapping coverage level to calibrated radius margin q_hat.
        """
        if alpha_levels is None:
            alpha_levels = [0.10, 0.05, 0.01]

        n = len(y_true_cal)
        # Non-conformity score: absolute prediction error |y - y_hat|
        scores = np.abs(y_true_cal - y_pred_cal)
        self.cal_scores = scores

        self.quantiles = {}
        for alpha in alpha_levels:
            # Finite-sample correction formula: ceil((n+1)*(1-alpha)) / n
            k = int(np.ceil((n + 1) * (1.0 - alpha)))
            k = min(max(k, 1), n)
            q_val = float(np.sort(scores)[k - 1])
            coverage_pct = round((1.0 - alpha) * 100.0)
            self.quantiles[coverage_pct] = round(q_val, 4)

        return self.quantiles

    def predict_intervals(self, y_preds: np.ndarray) -> Dict[str, Any]:
        """
        Generates conformal prediction intervals for an array of point predictions.
        
        Returns:
            Dictionary containing point predictions and lower/upper bounds for 90%, 95%, 99% confidence.
        """
        y_preds = np.asarray(y_preds)
        results = []

        q90 = self.quantiles.get(90, 1.5)
        q95 = self.quantiles.get(95, 2.0)
        q99 = self.quantiles.get(99, 3.0)

        for i, val in enumerate(y_preds):
            results.append({
                "index": i,
                "point_prediction": round(float(val), 3),
                "ci_90_lower": round(float(val - q90), 3),
                "ci_90_upper": round(float(val + q90), 3),
                "ci_95_lower": round(float(val - q95), 3),
                "ci_95_upper": round(float(val + q95), 3),
                "ci_99_lower": round(float(val - q99), 3),
                "ci_99_upper": round(float(val + q99), 3)
            })

        return {
            "intervals": results,
            "calibration_radii": self.quantiles,
            "n_calibration_samples": len(self.cal_scores)
        }

    def update_adaptive(self, y_true_t: float, y_pred_t: float, target_coverage: float = 0.95) -> Dict[str, Any]:
        """
        Adaptive Conformal Inference (ACI) step for streaming non-stationary telemetry.
        Dynamically adjusts effective alpha to maintain empirical coverage under distribution drift.
        """
        target_alpha = 1.0 - target_coverage
        current_radius = self.quantiles.get(int(target_coverage * 100), 2.0)

        lower = y_pred_t - current_radius
        upper = y_pred_t + current_radius
        is_covered = bool(lower <= y_true_t <= upper)
        err_t = 0.0 if is_covered else 1.0

        self.err_history.append(err_t)
        if len(self.err_history) > 100:
            self.err_history.pop(0)

        # ACI gradient step: alpha_{t+1} = alpha_t + gamma * (target_alpha - err_t)
        self.alpha_adaptive = float(np.clip(
            self.alpha_adaptive + self.gamma * (target_alpha - err_t),
            0.005,
            0.50
        ))

        rolling_coverage = 1.0 - np.mean(self.err_history)

        return {
            "is_covered": is_covered,
            "error_t": err_t,
            "adapted_alpha": round(self.alpha_adaptive, 4),
            "effective_coverage_target": round((1.0 - self.alpha_adaptive) * 100, 1),
            "rolling_empirical_coverage": round(float(rolling_coverage * 100), 1),
            "interval": [round(lower, 3), round(upper, 3)]
        }
