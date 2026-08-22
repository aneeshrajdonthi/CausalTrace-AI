"""
CausalTrace AI - FastAPI Backend & High-Frequency Streaming Service
Exposes REST endpoints & WebSocket streams for Causal DAG Discovery, Double Machine Learning,
Counterfactual Optimization, and Conformal Uncertainty Bands.
"""

import asyncio
import json
import numpy as np
from typing import Dict, List, Any, Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.ensemble import GradientBoostingRegressor

from core.causal_dag import CausalDAGDiscovery
from core.dml_engine import DoubleMachineLearningEngine
from core.counterfactual import CounterfactualOptimizer
from core.conformal_predictor import ConformalPredictor
from core.synthetic_stream import IndustrialCausalSimulator, FEATURE_DEFINITIONS

app = FastAPI(
    title="CausalTrace AI Engine",
    description="Enterprise Causal Machine Learning, DAG Discovery & Prescriptive Root-Cause Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global Simulation & ML State
simulator = IndustrialCausalSimulator(seed=42)
X_train, y_risk_train, y_rul_train, feature_names = simulator.generate_batch(n_samples=1200)

# Train baseline surrogate models for fast real-time inference
risk_surrogate = GradientBoostingRegressor(n_estimators=80, max_depth=4, random_state=42)
risk_surrogate.fit(X_train, y_risk_train)

rul_surrogate = GradientBoostingRegressor(n_estimators=80, max_depth=4, random_state=42)
rul_surrogate.fit(X_train, y_rul_train)

# Calibrate Conformal Predictor for RUL
conformal_engine = ConformalPredictor(gamma_adapt=0.015)
y_rul_pred_cal = rul_surrogate.predict(X_train[:400])
conformal_engine.calibrate(y_rul_train[:400], y_rul_pred_cal, alpha_levels=[0.10, 0.05, 0.01])

# Cache Causal DAG
dag_engine = CausalDAGDiscovery(lambda1=0.06, max_iter=80)
cached_dag = dag_engine.fit(X_train, feature_names=feature_names, threshold=0.12)

# Rolling history
telemetry_history: List[Dict[str, Any]] = []


# Pydantic Schemas
class DMLEstimateRequest(BaseModel):
    treatment: str = Field(default="coolant_pressure_bar")
    outcome: str = Field(default="vibration_rms_g")
    model_type: str = Field(default="gradient_boosting")


class CounterfactualRequest(BaseModel):
    sensor_state: Optional[Dict[str, float]] = None
    target_risk: float = Field(default=0.06, ge=0.01, le=0.50)


class FaultInjectRequest(BaseModel):
    fault_type: str = Field(..., example="coolant_leak")
    severity: float = Field(default=1.0, ge=0.1, le=2.0)


# REST Endpoints
@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "CausalTrace AI Engine",
        "version": "1.0.0",
        "active_fault": simulator.active_fault
    }


@app.get("/api/features")
def get_features():
    return {
        "features": FEATURE_DEFINITIONS,
        "feature_names": feature_names
    }


@app.post("/api/causal/discover-dag")
def discover_dag(threshold: float = Query(0.12, ge=0.05, le=0.50), lambda1: float = Query(0.06, ge=0.01, le=0.20)):
    global cached_dag
    engine = CausalDAGDiscovery(lambda1=lambda1, max_iter=80)
    cached_dag = engine.fit(X_train, feature_names=feature_names, threshold=threshold)
    return cached_dag


@app.get("/api/causal/dag")
def get_cached_dag():
    return cached_dag


@app.post("/api/causal/estimate-effect")
def estimate_treatment_effect(req: DMLEstimateRequest):
    if req.treatment not in feature_names or req.outcome not in feature_names:
        raise HTTPException(status_code=400, detail="Invalid treatment or outcome feature name.")
    
    t_idx = feature_names.index(req.treatment)
    o_idx = feature_names.index(req.outcome)
    
    D = X_train[:, t_idx]
    Y = X_train[:, o_idx]
    confounder_indices = [i for i in range(len(feature_names)) if i not in (t_idx, o_idx)]
    X_conf = X_train[:, confounder_indices]

    dml = DoubleMachineLearningEngine(n_splits=4, model_type=req.model_type)
    res = dml.estimate_ate(
        X_confounders=X_conf,
        D_treatment=D,
        Y_outcome=Y,
        treatment_name=req.treatment,
        outcome_name=req.outcome
    )
    return res


@app.post("/api/causal/counterfactual-recommendation")
def get_counterfactual_recommendation(req: CounterfactualRequest):
    # If sensor state not provided, use current live simulator state
    if req.sensor_state:
        x_vec = np.array([req.sensor_state.get(k, FEATURE_DEFINITIONS[k]["default"]) for k in feature_names])
    else:
        latest = simulator.step_live()
        x_vec = np.array([latest[k] for k in feature_names])

    bounds = {k: (v["min"], v["max"]) for k, v in FEATURE_DEFINITIONS.items()}
    immutable = ["ambient_temp_c", "tool_wear_microns"]

    optimizer = CounterfactualOptimizer(
        predictor_fn=risk_surrogate.predict,
        feature_names=feature_names,
        feature_bounds=bounds,
        immutable_features=immutable
    )

    res = optimizer.optimize_intervention(x_vec, target_risk=req.target_risk)
    return res


@app.post("/api/causal/conformal-bounds")
def get_conformal_bounds():
    sample_preds = rul_surrogate.predict(X_train[400:460])
    res = conformal_engine.predict_intervals(sample_preds)
    return res


@app.post("/api/telemetry/inject-fault")
def inject_fault(req: FaultInjectRequest):
    simulator.inject_fault(req.fault_type, req.severity)
    return {"message": f"Fault '{req.fault_type}' injected with severity {req.severity}.", "active_fault": simulator.active_fault}


@app.post("/api/telemetry/clear-fault")
def clear_fault():
    simulator.clear_fault()
    return {"message": "All faults cleared.", "active_fault": None}


@app.get("/api/telemetry/snapshot")
def get_telemetry_snapshot():
    telemetry = simulator.step_live()
    # Add to rolling history
    telemetry_history.append(telemetry)
    if len(telemetry_history) > 120:
        telemetry_history.pop(0)
    return telemetry


@app.get("/api/telemetry/history")
def get_telemetry_history(limit: int = Query(60, ge=10, le=120)):
    return telemetry_history[-limit:]


# WebSocket Streaming Telemetry Endpoint
@app.websocket("/ws/telemetry")
async def websocket_telemetry_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            # Check for client messages (e.g. control overrides or fault injections)
            try:
                data = await asyncio.wait_for(websocket.receive_text(), timeout=0.05)
                msg = json.loads(data)
                if msg.get("action") == "inject_fault":
                    simulator.inject_fault(msg.get("fault_type", "coolant_leak"), msg.get("severity", 1.0))
                elif msg.get("action") == "clear_fault":
                    simulator.clear_fault()
            except asyncio.TimeoutError:
                pass

            # Step simulation
            telemetry = simulator.step_live()
            telemetry_history.append(telemetry)
            if len(telemetry_history) > 120:
                telemetry_history.pop(0)

            # Check if high risk, compute conformal bounds & auto-generate counterfactual
            conformal_step = conformal_engine.update_adaptive(
                y_true_t=telemetry["remaining_useful_life_hrs"],
                y_pred_t=float(rul_surrogate.predict(np.array([[telemetry[k] for k in feature_names]]))[0])
            )

            payload = {
                "telemetry": telemetry,
                "conformal": conformal_step
            }

            await websocket.send_text(json.dumps(payload))
            await asyncio.sleep(0.8)

    except WebSocketDisconnect:
        pass
