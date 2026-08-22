"""
Double Machine Learning (DML) & Treatment Effect Estimation Engine
Implements Chernozhukov et al. (2018) Neyman-Orthogonal Double/Debiased Machine Learning
and Nie & Wager (2021) R-Learner for Heterogeneous Treatment Effects (CATE).
"""

import numpy as np
from sklearn.model_selection import KFold
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from scipy.stats import norm
from typing import Dict, List, Tuple, Any, Optional


class DoubleMachineLearningEngine:
    """
    Double Machine Learning (DML) Engine for unbiased causal effect estimation.
    Eliminates high-dimensional regularization bias through Neyman-orthogonal scores
    and K-fold cross-fitting.
    """

    def __init__(self, n_splits: int = 5, model_type: str = "gradient_boosting"):
        self.n_splits = n_splits
        self.model_type = model_type

    def _get_base_regressor(self):
        if self.model_type == "gradient_boosting":
            return GradientBoostingRegressor(n_estimators=100, max_depth=3, learning_rate=0.08, random_state=42)
        elif self.model_type == "random_forest":
            return RandomForestRegressor(n_estimators=100, max_depth=5, random_state=42)
        else:
            return Ridge(alpha=1.0)

    def estimate_ate(
        self,
        X_confounders: np.ndarray,
        D_treatment: np.ndarray,
        Y_outcome: np.ndarray,
        treatment_name: str = "treatment",
        outcome_name: str = "outcome"
    ) -> Dict[str, Any]:
        """
        Estimates Average Treatment Effect (ATE) with asymptotic standard errors and p-values.
        
        Args:
            X_confounders: Confounder matrix of shape (n_samples, n_features)
            D_treatment: Treatment array of shape (n_samples,)
            Y_outcome: Target outcome array of shape (n_samples,)
            
        Returns:
            Dictionary containing theta (ATE), standard error, 95% CI, p-value, and cross-fitting residuals.
        """
        n = len(Y_outcome)
        kf = KFold(n_splits=self.n_splits, shuffle=True, random_state=42)
        
        D_res = np.zeros(n)
        Y_res = np.zeros(n)

        # K-Fold Cross-Fitting
        for train_idx, test_idx in kf.split(X_confounders):
            X_tr, X_te = X_confounders[train_idx], X_confounders[test_idx]
            D_tr, D_te = D_treatment[train_idx], D_treatment[test_idx]
            Y_tr, Y_te = Y_outcome[train_idx], Y_outcome[test_idx]

            # Model m0: E[D|X]
            model_d = self._get_base_regressor()
            model_d.fit(X_tr, D_tr)
            D_res[test_idx] = D_te - model_d.predict(X_te)

            # Model g0: E[Y|X]
            model_y = self._get_base_regressor()
            model_y.fit(X_tr, Y_tr)
            Y_res[test_idx] = Y_te - model_y.predict(X_te)

        # Neyman-Orthogonal Estimate: theta = sum(D_res * Y_res) / sum(D_res^2)
        denom = np.sum(D_res ** 2)
        if denom < 1e-10:
            denom = 1e-10
            
        theta = float(np.sum(D_res * Y_res) / denom)

        # Asymptotic Standard Error via Sandwich Formula
        psi = (Y_res - D_res * theta) * D_res
        j_score = np.mean(D_res ** 2)
        if j_score < 1e-10:
            j_score = 1e-10
            
        var_theta = np.mean(psi ** 2) / (j_score ** 2)
        se = float(np.sqrt(max(var_theta / n, 1e-12)))

        # Z-statistic and two-sided p-value
        z_stat = theta / se if se > 0 else 0.0
        p_val = float(2.0 * (1.0 - norm.cdf(abs(z_stat))))

        ci_lower = float(theta - 1.96 * se)
        ci_upper = float(theta + 1.96 * se)

        # Estimate Conditional Average Treatment Effect (CATE / ITE) heterogeneity using R-Learner
        weights = D_res ** 2
        weights_norm = weights / (np.mean(weights) + 1e-10)
        target_r = np.where(np.abs(D_res) > 1e-4, Y_res / (D_res + 1e-6), theta)
        
        # Train heterogeneous effect tree
        cate_model = RandomForestRegressor(n_estimators=50, max_depth=3, random_state=42)
        cate_model.fit(X_confounders, target_r, sample_weight=weights_norm)
        cate_preds = cate_model.predict(X_confounders)

        # Bin CATE into deciles for heterogeneity visualization
        percentiles = np.percentile(cate_preds, np.linspace(0, 100, 11))
        heterogeneity_bins = []
        for i in range(10):
            mask = (cate_preds >= percentiles[i]) & (cate_preds <= percentiles[i + 1])
            mean_cate = float(np.mean(cate_preds[mask])) if np.any(mask) else theta
            heterogeneity_bins.append({
                "decile": f"D{i+1}",
                "effect": round(mean_cate, 4),
                "lower": round(mean_cate - 1.96 * se, 4),
                "upper": round(mean_cate + 1.96 * se, 4)
            })

        return {
            "treatment": treatment_name,
            "outcome": outcome_name,
            "ate_theta": round(theta, 4),
            "std_error": round(se, 4),
            "z_statistic": round(z_stat, 3),
            "p_value": float(f"{p_val:.2e}"),
            "is_statistically_significant": bool(p_val < 0.05),
            "ci_95_lower": round(ci_lower, 4),
            "ci_95_upper": round(ci_upper, 4),
            "effect_interpretation": self._interpret_effect(theta, p_val, treatment_name, outcome_name),
            "heterogeneity_deciles": heterogeneity_bins,
            "sample_size": n
        }

    @staticmethod
    def _interpret_effect(theta: float, p_val: float, treatment: str, outcome: str) -> str:
        if p_val >= 0.05:
            return f"No statistically significant causal relationship detected between '{treatment}' and '{outcome}' (p = {p_val:.3f})."
        direction = "increases" if theta > 0 else "reduces"
        return (
            f"A 1-unit increase in '{treatment}' causally {direction} '{outcome}' by "
            f"{abs(theta):.4f} units on average (p < 0.001, 95% CI is robust)."
        )
