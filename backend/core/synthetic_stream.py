"""
Industrial Multi-Sensor Causal Telemetry Simulator
Generates high-frequency multi-sensor streams with physically grounded Structural Equation Models (SEM).
Supports causal interventions, fault injections, and ground-truth DAG validation.
"""

import numpy as np
import time
from typing import Dict, List, Tuple, Any, Optional


FEATURE_DEFINITIONS = {
    "ambient_temp_c": {"min": 15.0, "max": 42.0, "default": 24.0, "type": "exogenous", "unit": "°C"},
    "spindle_speed_rpm": {"min": 3000.0, "max": 18000.0, "default": 9500.0, "type": "actionable", "unit": "RPM"},
    "feed_rate_mmpm": {"min": 400.0, "max": 3200.0, "default": 1400.0, "type": "actionable", "unit": "mm/min"},
    "coolant_pressure_bar": {"min": 10.0, "max": 70.0, "default": 45.0, "type": "actionable", "unit": "bar"},
    "lubricant_flow_lpm": {"min": 0.5, "max": 5.0, "default": 2.6, "type": "actionable", "unit": "L/min"},
    "bearing_temp_c": {"min": 30.0, "max": 115.0, "default": 55.0, "type": "sensor_state", "unit": "°C"},
    "vibration_rms_g": {"min": 0.2, "max": 8.5, "default": 1.2, "type": "sensor_state", "unit": "g"},
    "acoustic_emission_db": {"min": 35.0, "max": 110.0, "default": 62.0, "type": "sensor_state", "unit": "dB"},
    "tool_wear_microns": {"min": 0.0, "max": 350.0, "default": 45.0, "type": "degradation", "unit": "µm"},
}


class IndustrialCausalSimulator:
    """
    Structural Causal Model (SCM) Simulator for Industrial Machining / Turbomachinery.
    """

    def __init__(self, seed: int = 42):
        np.random.seed(seed)
        self.tick_count = 0
        self.active_fault = None
        self.fault_severity = 0.0
        self.current_state = self._init_state()
        self.feature_names = list(FEATURE_DEFINITIONS.keys())

    def _init_state(self) -> Dict[str, float]:
        return {k: v["default"] for k, v in FEATURE_DEFINITIONS.items()}

    def inject_fault(self, fault_type: str, severity: float = 1.0):
        """
        Injects a physical anomaly:
        - 'coolant_leak': Drops coolant pressure, causes thermal runaway
        - 'bearing_imbalance': Spikes vibration and acoustic emission
        - 'lubricant_clog': Starves lubrication, increases friction and bearing temp
        - 'extreme_overfeed': Spikes feed rate and tool wear
        """
        self.active_fault = fault_type
        self.fault_severity = max(0.1, min(severity, 2.0))

    def clear_fault(self):
        self.active_fault = None
        self.fault_severity = 0.0

    def generate_batch(self, n_samples: int = 1500, noise_std: float = 0.05) -> Tuple[np.ndarray, np.ndarray, np.ndarray, List[str]]:
        """
        Generates an observational dataset of shape (n_samples, d) following the true SCM.
        
        Returns:
            X: Matrix of sensor features
            Y_risk: Degradation risk (0.0 to 1.0)
            Y_rul: Remaining Useful Life in hours
            feature_names: List of feature strings
        """
        # 1. Exogenous Root Causes
        ambient = np.random.normal(24.0, 3.5, n_samples)
        rpm = np.random.uniform(4000.0, 16000.0, n_samples)
        feed = np.random.uniform(600.0, 2600.0, n_samples)
        coolant = np.random.normal(48.0, 6.0, n_samples)
        lubricant = np.random.normal(2.8, 0.5, n_samples)

        # Apply clipping to physical bounds
        ambient = np.clip(ambient, 15.0, 42.0)
        coolant = np.clip(coolant, 10.0, 70.0)
        lubricant = np.clip(lubricant, 0.5, 5.0)

        # 2. Structural Equation: bearing_temp = f(ambient, rpm, lubricant) + noise
        bearing_temp = (
            25.0
            + 0.55 * ambient
            + 0.0028 * (rpm - 4000.0)
            - 5.2 * (lubricant - 2.0)
            + np.random.normal(0, 1.5, n_samples)
        )
        bearing_temp = np.clip(bearing_temp, 30.0, 115.0)

        # 3. Structural Equation: vibration_rms = f(rpm, feed, bearing_temp, coolant) + noise
        vibration = (
            0.4
            + 0.00015 * (rpm - 4000.0)
            + 0.0004 * (feed - 600.0)
            + 0.025 * (bearing_temp - 50.0)
            - 0.015 * (coolant - 40.0)
            + np.random.normal(0, 0.15, n_samples)
        )
        vibration = np.clip(vibration, 0.2, 8.5)

        # 4. Structural Equation: acoustic_emission = f(vibration, feed) + noise
        acoustic = (
            42.0
            + 8.5 * vibration
            + 0.008 * feed
            + np.random.normal(0, 2.0, n_samples)
        )
        acoustic = np.clip(acoustic, 35.0, 110.0)

        # 5. Structural Equation: tool_wear = f(acoustic, vibration, bearing_temp) + noise
        tool_wear = (
            15.0
            + 1.8 * (acoustic - 40.0)
            + 12.0 * vibration
            + 0.8 * (bearing_temp - 45.0)
            + np.random.normal(0, 4.0, n_samples)
        )
        tool_wear = np.clip(tool_wear, 0.0, 350.0)

        # Assemble feature matrix X
        X = np.column_stack([
            ambient,
            rpm,
            feed,
            coolant,
            lubricant,
            bearing_temp,
            vibration,
            acoustic,
            tool_wear
        ])

        # Target: Risk of system failure (Sigmoid function)
        z = (
            -5.5
            + 0.035 * (bearing_temp - 60.0)
            + 0.85 * (vibration - 2.0)
            + 0.045 * (acoustic - 65.0)
            + 0.018 * (tool_wear - 80.0)
            - 0.04 * (coolant - 45.0)
        )
        risk = 1.0 / (1.0 + np.exp(-z))
        risk = np.clip(risk, 0.001, 0.999)

        # Target: Remaining Useful Life (hours)
        rul = np.maximum(5.0, 450.0 - 0.9 * tool_wear - 35.0 * vibration - 1.5 * bearing_temp + np.random.normal(0, 10, n_samples))

        return X, risk, rul, self.feature_names

    def step_live(self, user_controls: Optional[Dict[str, float]] = None) -> Dict[str, Any]:
        """
        Advances the physical simulation by 1 timestep and returns current telemetry.
        """
        self.tick_count += 1
        t = self.tick_count

        # Base controls (can be overridden by user in What-If Studio)
        ambient = 24.0 + 3.0 * np.sin(t / 25.0) + np.random.normal(0, 0.3)
        rpm = user_controls.get("spindle_speed_rpm", 9500.0 + 800.0 * np.sin(t / 15.0)) if user_controls else (9500.0 + 800.0 * np.sin(t / 15.0))
        feed = user_controls.get("feed_rate_mmpm", 1400.0 + 150.0 * np.cos(t / 20.0)) if user_controls else (1400.0 + 150.0 * np.cos(t / 20.0))
        coolant = user_controls.get("coolant_pressure_bar", 48.0) if user_controls else 48.0
        lubricant = user_controls.get("lubricant_flow_lpm", 2.8) if user_controls else 2.8

        # Apply active faults
        if self.active_fault == "coolant_leak":
            coolant = max(8.0, coolant - 32.0 * self.fault_severity)
        elif self.active_fault == "lubricant_clog":
            lubricant = max(0.3, lubricant - 2.2 * self.fault_severity)
        elif self.active_fault == "bearing_imbalance":
            rpm = rpm + 2500.0 * self.fault_severity

        # SCM Propagation
        bearing_temp = (
            25.0
            + 0.55 * ambient
            + 0.0028 * (rpm - 4000.0)
            - 5.2 * (lubricant - 2.0)
            + (18.0 * self.fault_severity if self.active_fault == "thermal_runaway" else 0.0)
            + np.random.normal(0, 0.4)
        )

        vibration = (
            0.4
            + 0.00015 * (rpm - 4000.0)
            + 0.0004 * (feed - 600.0)
            + 0.025 * (bearing_temp - 50.0)
            - 0.015 * (coolant - 40.0)
            + (1.8 * self.fault_severity if self.active_fault == "bearing_imbalance" else 0.0)
            + np.random.normal(0, 0.05)
        )

        acoustic = (
            42.0
            + 8.5 * vibration
            + 0.008 * feed
            + np.random.normal(0, 0.8)
        )

        tool_wear = min(350.0, 45.0 + t * 0.15 + (15.0 * vibration))

        z = (
            -5.5
            + 0.035 * (bearing_temp - 60.0)
            + 0.85 * (vibration - 2.0)
            + 0.045 * (acoustic - 65.0)
            + 0.018 * (tool_wear - 80.0)
            - 0.04 * (coolant - 45.0)
        )
        risk = float(1.0 / (1.0 + np.exp(-z)))
        rul = float(max(5.0, 450.0 - 0.9 * tool_wear - 35.0 * vibration - 1.5 * bearing_temp))

        telemetry = {
            "timestamp": time.time(),
            "tick": self.tick_count,
            "ambient_temp_c": round(float(ambient), 2),
            "spindle_speed_rpm": round(float(rpm), 1),
            "feed_rate_mmpm": round(float(feed), 1),
            "coolant_pressure_bar": round(float(coolant), 2),
            "lubricant_flow_lpm": round(float(lubricant), 2),
            "bearing_temp_c": round(float(bearing_temp), 2),
            "vibration_rms_g": round(float(vibration), 3),
            "acoustic_emission_db": round(float(acoustic), 2),
            "tool_wear_microns": round(float(tool_wear), 2),
            "degradation_risk": round(risk, 4),
            "remaining_useful_life_hrs": round(rul, 1),
            "status": "CRITICAL" if risk > 0.65 else ("WARNING" if risk > 0.35 else "HEALTHY"),
            "active_fault": self.active_fault
        }

        return telemetry
