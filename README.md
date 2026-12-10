<div align="center">

# ⚡ CausalTrace AI (v1.0 OS)

### Enterprise Causal Machine Learning, Structural DAG Discovery & Prescriptive Root-Cause Engine

[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB.svg?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110.0-009688.svg?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React 18](https://img.shields.io/badge/React-18.2-61DAFB.svg?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Polars](https://img.shields.io/badge/Polars-0.20-CD792C.svg?style=for-the-badge&logo=polars&logoColor=white)](https://pola.rs/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>CausalTrace AI</b> moves beyond predictive correlation to infer <i>true causal mechanisms</i> across high-dimensional industrial telemetry. Features continuous DAG discovery (NOTEARS), Double Machine Learning (DML) treatment effects, Lagrangian counterfactual optimization, and finite-sample distribution-free Conformal Prediction bounds.
</p>

</div>

---

## 🚀 Key Mathematical & Engineering Innovations

```
                                  +-------------------------------------------------------+
                                  |         High-Frequency Industrial Telemetry           |
                                  |     (CNC Machining / Turbomachinery Sensor Stream)    |
                                  +---------------------------+---------------------------+
                                                              |
                                               (Fast Ingestion via Polars)
                                                              v
                 +-----------------------------------------------------------------------------------------+
                 |                                  CausalTrace AI Core Engine                             |
                 |                                                                                         |
                 |  1. Structural Causal Discovery       2. Double Machine Learning (DML)                  |
                 |     min_W 1/(2n)||X - XW||_F^2           Orthogonalized Score:                          |
                 |     s.t. h(W) = Tr(exp(WoW)) - d = 0     theta = sum(D_res * Y_res) / sum(D_res^2)      |
                 |                                                                                         |
                 |  3. Prescriptive Counterfactuals      4. Distribution-Free Conformal Bands              |
                 |     min_{x*} L(f(x*), y_target)          P(Y_test in C(X_test)) >= 1 - alpha            |
                 |     + lambda * d_MAD(x*, x_orig)         Adaptive Conformal Inference (ACI)             |
                 +--------------------------------------------+--------------------------------------------+
                                                              |
                                              (WebSocket Telemetry & REST API)
                                                              v
                                  +-------------------------------------------------------+
                                  |            Glassmorphism Interactive Console          |
                                  |  - Topological DAG Visualizer & Edge Confidence       |
                                  |  - Real-Time "What-If" Counterfactual Slider Studio   |
                                  |  - CATE Heterogeneity Distribution Decile Inspector   |
                                  |  - Conformal 95% & 99% Coverage Envelope Charts       |
                                  +-------------------------------------------------------+
```

---

## 🔬 Mathematical Formulations

### 1. Structural Causal DAG Discovery (NOTEARS)
Formulates discrete graph search as a continuous equality-constrained optimization problem:
$$\min_{W \in \mathbb{R}^{d \times d}} \frac{1}{2n} \|X - XW\|_F^2 + \lambda_1 \|W\|_1 + \frac{\rho}{2} h(W)^2 + \alpha h(W)$$
Subject to the exact characterization of acyclicity:
$$h(W) = \text{Tr}\left(e^{W \circ W}\right) - d = 0$$

### 2. Double Machine Learning (DML / Chernozhukov et al.)
Solves the partially linear model to eliminate regularization shrinkage bias:
$$Y = D\theta_0 + g_0(X) + U, \quad \mathbb{E}[U \mid D, X] = 0$$
$$D = m_0(X) + V, \quad \mathbb{E}[V \mid X] = 0$$
Using $K$-Fold Cross-Fitting to compute out-of-fold residuals $\tilde{Y} = Y - \hat{g}(X)$ and $\tilde{D} = D - \hat{m}(X)$, the Neyman-orthogonal estimator is:
$$\hat{\theta}_0 = \frac{\sum_{i=1}^n \tilde{D}_i \tilde{Y}_i}{\sum_{i=1}^n \tilde{D}_i^2}$$

### 3. Prescriptive Counterfactual Optimization
Finds the minimal, actionable parameter intervention $x^*$ that shifts an unsafe high-risk state into the certified safe envelope:
$$\min_{x^*} \left(f(x^*) - y_{\text{target}}\right)^2 + \lambda_{\text{dist}} \sum_{j=1}^d \frac{|x^*_j - x_{\text{orig}, j}|}{\text{MAD}_j} + \lambda_{\text{sparse}} \sum_{j=1}^d \arctan\left(\frac{10 |x^*_j - x_{\text{orig}, j}|}{\text{MAD}_j}\right)$$
Subject to actionable box bounds $l_j \le x^*_j \le u_j$ and $x^*_k = x_{\text{orig}, k} \; \forall k \in \text{Immutable}$.

### 4. Distribution-Free Conformal Prediction
Provides finite-sample coverage guarantees without assuming Gaussian residuals:
$$\mathbb{P}\left(Y_{n+1} \in \left[\hat{\mu}(X_{n+1}) - \hat{q}, \; \hat{\mu}(X_{n+1}) + \hat{q}\right]\right) \ge 1 - \alpha$$
Where $\hat{q}$ is the $\lceil (n+1)(1-\alpha) \rceil / n$ empirical quantile of calibration residuals $|Y_i - \hat{\mu}(X_i)|$.

---

## ⚡ Quickstart

### 1. Run via Docker Compose (Recommended)
```bash
docker-compose up --build
```
* **Frontend Web App:** `http://localhost:5175`
* **FastAPI Backend API Docs:** `http://localhost:8000/docs`

---

### 2. Local Setup

#### Backend Setup
```bash
cd backend
python -m venv .venv
# On Windows:
.venv\Scripts\activate
# On Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
python -m pytest tests/ -v
uvicorn main:app --reload --port 8000
```

#### Frontend Setup
```bash
cd ../frontend
npm install
npm run dev
```
Open `http://localhost:5175` in your browser.

---

## 📝 Implementation notes and limitations

- **Data is synthetic.** `backend/core/synthetic_stream.py` generates CNC / turbomachinery sensor readings from a known causal graph, which is what makes it possible to check that discovery and effect estimates recover the true structure.
- All estimators (NOTEARS, double machine learning, counterfactual search, conformal intervals) are written from scratch in NumPy/SciPy/scikit-learn and covered by the PyTest suite below; they have not been validated on real plant data.

## 🧪 Automated PyTest Suite

```bash
cd backend
python -m pytest tests/ -v
```
Verified Test Coverage:
* `test_causal_dag.py`: Verifies strict acyclicity $h(W) < 10^{-4}$ and zero self-loops.
* `test_dml.py`: Verifies Neyman-orthogonal score recovery, asymptotic standard errors, and CATE heterogeneity deciles.
* `test_counterfactual.py`: Verifies L-BFGS-B risk reduction, immutable feature invariance, and sparsity.
* `test_conformal.py`: Verifies empirical coverage $\ge 1 - \alpha$ across test splits.

---

## 👤 Author

**Aneesh Raj Donthi**  
* **Role**: AI Engineer @ Tata Electronics | NIT Warangal '25  
* **LinkedIn**: [Aneesh Raj Donthi](https://www.linkedin.com/in/aneeshrajdonthi)  
* **GitHub**: [@aneeshrajdonthi](https://github.com/aneeshrajdonthi)  
* **Portfolio**: [freelanceportfolio-teal.vercel.app](https://freelanceportfolio-teal.vercel.app/)  
