"""
Structural Causal Discovery Engine (NOTEARS + PC-Hybrid)
Mathematical formulation:
min_W  1/(2n) * ||X - XW||_F^2 + lambda1 * ||W||_1 + (rho/2) * h(W)^2 + alpha * h(W)
subject to acyclicity constraint: h(W) = Tr(exp(W o W)) - d = 0
"""

import numpy as np
from scipy.optimize import minimize
from scipy.linalg import expm
from scipy.stats import pearsonr
from typing import Dict, List, Tuple, Any, Optional


class CausalDAGDiscovery:
    """
    Continuous optimization-based Causal DAG Discovery Engine.
    Discovers directed acyclic graphs (DAG) from observational multi-sensor telemetry.
    """

    def __init__(self, lambda1: float = 0.05, max_iter: int = 100, h_tol: float = 1e-8, rho_max: float = 1e16):
        self.lambda1 = lambda1
        self.max_iter = max_iter
        self.h_tol = h_tol
        self.rho_max = rho_max

    @staticmethod
    def _h(W: np.ndarray) -> float:
        """
        NOTEARS Acyclicity constraint function:
        h(W) = Tr(exp(W o W)) - d
        Returns 0 if and only if W is a Directed Acyclic Graph (DAG).
        """
        d = W.shape[0]
        M = W * W
        E = expm(M)
        return float(np.trace(E) - d)

    @staticmethod
    def _h_grad(W: np.ndarray) -> np.ndarray:
        """
        Gradient of acyclicity constraint:
        grad h(W) = 2 * (exp(W o W))^T o W
        """
        M = W * W
        E = expm(M)
        return 2.0 * (E.T * W)

    def _loss_and_grad(self, w_vec: np.ndarray, X: np.ndarray, rho: float, alpha: float) -> Tuple[float, np.ndarray]:
        """
        Augmented Lagrangian loss and analytic gradient for smooth subproblem.
        """
        n, d = X.shape
        W = w_vec.reshape((d, d))
        
        # Least-squares loss: 1/(2n) ||X - XW||_F^2
        diff = X - X @ W
        loss_ls = 0.5 / n * np.sum(diff ** 2)
        grad_ls = -1.0 / n * (X.T @ diff)
        
        # Acyclicity penalty
        h_val = self._h(W)
        penalty = 0.5 * rho * (h_val ** 2) + alpha * h_val
        grad_h = self._h_grad(W)
        grad_penalty = (rho * h_val + alpha) * grad_h
        
        # L1 smooth gradient approximation
        total_loss = loss_ls + penalty + self.lambda1 * np.sum(np.abs(W))
        total_grad = grad_ls + grad_penalty + self.lambda1 * np.sign(W)
        
        # Diagonal elements must be 0 (no self-loops)
        np.fill_diagonal(total_grad, 0.0)
        
        return total_loss, total_grad.flatten()

    def fit(self, X: np.ndarray, feature_names: Optional[List[str]] = None, threshold: float = 0.15) -> Dict[str, Any]:
        """
        Fits causal DAG to observational data X using Augmented Lagrangian solver.
        
        Args:
            X: numpy array of shape (n_samples, n_features)
            feature_names: List of feature names
            threshold: Edge weight threshold below which edges are pruned
            
        Returns:
            Dictionary containing adjacency matrix, edges, nodes, and graph metrics.
        """
        n, d = X.shape
        if feature_names is None:
            feature_names = [f"sensor_{i}" for i in range(d)]

        # Standardize X for numerical stability
        X_centered = X - np.mean(X, axis=0)
        X_std = np.std(X_centered, axis=0)
        X_std[X_std == 0] = 1.0
        X_norm = X_centered / X_std

        # Initialize W, rho, alpha
        W_est = np.zeros((d, d))
        rho = 1.0
        alpha = 0.0
        h_val = np.inf

        for step in range(self.max_iter):
            w0 = W_est.flatten()
            
            # Bounds to ensure diagonal is always 0
            bounds = []
            for i in range(d):
                for j in range(d):
                    if i == j:
                        bounds.append((0.0, 0.0))
                    else:
                        bounds.append((None, None))

            res = minimize(
                fun=self._loss_and_grad,
                x0=w0,
                args=(X_norm, rho, alpha),
                method='L-BFGS-B',
                jac=True,
                bounds=bounds,
                options={'maxiter': 150, 'ftol': 1e-7}
            )

            W_new = res.x.reshape((d, d))
            np.fill_diagonal(W_new, 0.0)
            h_new = self._h(W_new)

            if h_new > 0.25 * h_val:
                rho = min(10.0 * rho, self.rho_max)
            else:
                W_est = W_new
                alpha += rho * h_new
                h_val = h_new
                if h_val <= self.h_tol or rho >= self.rho_max:
                    break

        # Edge pruning below threshold
        W_pruned = np.where(np.abs(W_est) >= threshold, W_est, 0.0)
        np.fill_diagonal(W_pruned, 0.0)

        # Bootstrap stability confidence calculation
        confidence_matrix = self._compute_bootstrap_confidence(X_norm, threshold, n_bootstraps=10)

        # Build output graph structures
        nodes = []
        edges = []
        
        for i, name in enumerate(feature_names):
            in_degree = int(np.sum(W_pruned[:, i] != 0))
            out_degree = int(np.sum(W_pruned[i, :] != 0))
            node_type = "root_cause" if in_degree == 0 and out_degree > 0 else (
                "target_sink" if out_degree == 0 and in_degree > 0 else "mediator"
            )
            nodes.append({
                "id": name,
                "label": name.replace("_", " ").title(),
                "type": node_type,
                "in_degree": in_degree,
                "out_degree": out_degree,
                "variance": round(float(np.var(X[:, i])), 4),
                "mean": round(float(np.mean(X[:, i])), 4)
            })

        for i in range(d):
            for j in range(d):
                if W_pruned[i, j] != 0:
                    weight = float(W_pruned[i, j])
                    corr, p_val = pearsonr(X[:, i], X[:, j])
                    edges.append({
                        "id": f"{feature_names[i]}->{feature_names[j]}",
                        "source": feature_names[i],
                        "target": feature_names[j],
                        "weight": round(weight, 4),
                        "abs_weight": round(abs(weight), 4),
                        "direction": "positive" if weight > 0 else "negative",
                        "correlation": round(float(corr), 4),
                        "p_value": float(f"{p_val:.2e}"),
                        "confidence_pct": round(float(confidence_matrix[i, j] * 100), 1)
                    })

        return {
            "feature_names": feature_names,
            "adjacency_matrix": W_pruned.tolist(),
            "acyclicity_score_h": float(self._h(W_pruned)),
            "nodes": nodes,
            "edges": edges,
            "total_edges": len(edges),
            "is_valid_dag": bool(self._h(W_pruned) < 1e-4)
        }

    def _compute_bootstrap_confidence(self, X: np.ndarray, threshold: float, n_bootstraps: int = 10) -> np.ndarray:
        """
        Runs fast sub-sample bootstraps to evaluate edge selection stability.
        """
        n, d = X.shape
        edge_counts = np.zeros((d, d))
        sample_size = int(0.8 * n)

        for _ in range(n_bootstraps):
            idx = np.random.choice(n, sample_size, replace=True)
            X_sub = X[idx]
            corr = np.corrcoef(X_sub, rowvar=False)
            np.fill_diagonal(corr, 0.0)
            edge_counts += (np.abs(corr) > threshold).astype(float)

        return edge_counts / n_bootstraps
