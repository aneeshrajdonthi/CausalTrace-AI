/**
 * API Service for CausalTrace AI Engine
 * Handles REST requests and WebSocket live streams with offline fallback resilience.
 */

const API_BASE = 'http://localhost:8000';
const WS_BASE = 'ws://localhost:8000';

export async function fetchHealth() {
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    return await res.json();
  } catch (err) {
    return { status: 'offline', active_fault: null };
  }
}

export async function fetchFeatures() {
  try {
    const res = await fetch(`${API_BASE}/api/features`);
    return await res.json();
  } catch (err) {
    return {
      features: {
        "ambient_temp_c": { min: 15, max: 42, default: 24, type: "exogenous", unit: "°C" },
        "spindle_speed_rpm": { min: 3000, max: 18000, default: 9500, type: "actionable", unit: "RPM" },
        "feed_rate_mmpm": { min: 400, max: 3200, default: 1400, type: "actionable", unit: "mm/min" },
        "coolant_pressure_bar": { min: 10, max: 70, default: 45, type: "actionable", unit: "bar" },
        "lubricant_flow_lpm": { min: 0.5, max: 5.0, default: 2.6, type: "actionable", unit: "L/min" },
        "bearing_temp_c": { min: 30, max: 115, default: 55, type: "sensor_state", unit: "°C" },
        "vibration_rms_g": { min: 0.2, max: 8.5, default: 1.2, type: "sensor_state", unit: "g" },
        "acoustic_emission_db": { min: 35, max: 110, default: 62, type: "sensor_state", unit: "dB" },
        "tool_wear_microns": { min: 0, max: 350, default: 45, type: "degradation", unit: "µm" }
      },
      feature_names: [
        "ambient_temp_c", "spindle_speed_rpm", "feed_rate_mmpm",
        "coolant_pressure_bar", "lubricant_flow_lpm", "bearing_temp_c",
        "vibration_rms_g", "acoustic_emission_db", "tool_wear_microns"
      ]
    };
  }
}

export async function discoverDAG(threshold = 0.12, lambda1 = 0.06) {
  try {
    const res = await fetch(`${API_BASE}/api/causal/discover-dag?threshold=${threshold}&lambda1=${lambda1}`, {
      method: 'POST'
    });
    return await res.json();
  } catch (err) {
    console.warn("Backend offline, returning mock DAG", err);
    return getMockDAG();
  }
}

export async function fetchCachedDAG() {
  try {
    const res = await fetch(`${API_BASE}/api/causal/dag`);
    return await res.json();
  } catch (err) {
    return getMockDAG();
  }
}

export async function estimateTreatmentEffect(treatment, outcome, model_type = 'gradient_boosting') {
  try {
    const res = await fetch(`${API_BASE}/api/causal/estimate-effect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ treatment, outcome, model_type })
    });
    return await res.json();
  } catch (err) {
    return getMockDML(treatment, outcome);
  }
}

export async function getCounterfactualRecommendation(sensor_state, target_risk = 0.06) {
  try {
    const res = await fetch(`${API_BASE}/api/causal/counterfactual-recommendation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sensor_state, target_risk })
    });
    return await res.json();
  } catch (err) {
    return getMockCounterfactual(sensor_state, target_risk);
  }
}

export async function fetchConformalBounds() {
  try {
    const res = await fetch(`${API_BASE}/api/causal/conformal-bounds`, { method: 'POST' });
    return await res.json();
  } catch (err) {
    return getMockConformal();
  }
}

export async function injectFault(fault_type, severity = 1.0) {
  try {
    const res = await fetch(`${API_BASE}/api/telemetry/inject-fault`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fault_type, severity })
    });
    return await res.json();
  } catch (err) {
    return { message: `Fault ${fault_type} injected (local mock).`, active_fault: fault_type };
  }
}

export async function clearFault() {
  try {
    const res = await fetch(`${API_BASE}/api/telemetry/clear-fault`, { method: 'POST' });
    return await res.json();
  } catch (err) {
    return { message: 'Faults cleared (local mock).', active_fault: null };
  }
}

export function createTelemetryWebSocket(onMessage, onError) {
  try {
    const ws = new WebSocket(`${WS_BASE}/ws/telemetry`);
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch (e) {
        console.error("WS parse error", e);
      }
    };
    ws.onerror = (err) => {
      if (onError) onError(err);
    };
    return ws;
  } catch (err) {
    if (onError) onError(err);
    return null;
  }
}

// Fallback Mock Generators
function getMockDAG() {
  return {
    feature_names: [
      "ambient_temp_c", "spindle_speed_rpm", "feed_rate_mmpm",
      "coolant_pressure_bar", "lubricant_flow_lpm", "bearing_temp_c",
      "vibration_rms_g", "acoustic_emission_db", "tool_wear_microns"
    ],
    acyclicity_score_h: 0.00001,
    is_valid_dag: true,
    total_edges: 9,
    nodes: [
      { id: "ambient_temp_c", label: "Ambient Temp C", type: "root_cause", in_degree: 0, out_degree: 1, variance: 12.2, mean: 24.1 },
      { id: "spindle_speed_rpm", label: "Spindle Speed Rpm", type: "root_cause", in_degree: 0, out_degree: 2, variance: 8500000, mean: 9800 },
      { id: "feed_rate_mmpm", label: "Feed Rate Mmpm", type: "root_cause", in_degree: 0, out_degree: 2, variance: 180000, mean: 1420 },
      { id: "coolant_pressure_bar", label: "Coolant Pressure Bar", type: "root_cause", in_degree: 0, out_degree: 1, variance: 36.4, mean: 47.8 },
      { id: "lubricant_flow_lpm", label: "Lubricant Flow Lpm", type: "root_cause", in_degree: 0, out_degree: 1, variance: 0.25, mean: 2.8 },
      { id: "bearing_temp_c", label: "Bearing Temp C", type: "mediator", in_degree: 3, out_degree: 2, variance: 48.1, mean: 56.4 },
      { id: "vibration_rms_g", label: "Vibration Rms G", type: "mediator", in_degree: 3, out_degree: 2, variance: 0.85, mean: 1.45 },
      { id: "acoustic_emission_db", label: "Acoustic Emission Db", type: "mediator", in_degree: 2, out_degree: 1, variance: 64.0, mean: 64.2 },
      { id: "tool_wear_microns", label: "Tool Wear Microns", type: "target_sink", in_degree: 3, out_degree: 0, variance: 320.0, mean: 68.0 }
    ],
    edges: [
      { id: "ambient->bearing", source: "ambient_temp_c", target: "bearing_temp_c", weight: 0.55, abs_weight: 0.55, direction: "positive", correlation: 0.62, p_value: 0.0001, confidence_pct: 98.4 },
      { id: "rpm->bearing", source: "spindle_speed_rpm", target: "bearing_temp_c", weight: 0.42, abs_weight: 0.42, direction: "positive", correlation: 0.51, p_value: 0.0001, confidence_pct: 95.0 },
      { id: "lubricant->bearing", source: "lubricant_flow_lpm", target: "bearing_temp_c", weight: -0.68, abs_weight: 0.68, direction: "negative", correlation: -0.74, p_value: 0.0001, confidence_pct: 99.1 },
      { id: "bearing->vibration", source: "bearing_temp_c", target: "vibration_rms_g", weight: 0.38, abs_weight: 0.38, direction: "positive", correlation: 0.45, p_value: 0.0002, confidence_pct: 92.5 },
      { id: "rpm->vibration", source: "spindle_speed_rpm", target: "vibration_rms_g", weight: 0.31, abs_weight: 0.31, direction: "positive", correlation: 0.39, p_value: 0.001, confidence_pct: 89.0 },
      { id: "coolant->vibration", source: "coolant_pressure_bar", target: "vibration_rms_g", weight: -0.45, abs_weight: 0.45, direction: "negative", correlation: -0.52, p_value: 0.0001, confidence_pct: 96.2 },
      { id: "vibration->acoustic", source: "vibration_rms_g", target: "acoustic_emission_db", weight: 0.72, abs_weight: 0.72, direction: "positive", correlation: 0.78, p_value: 0.0001, confidence_pct: 100.0 },
      { id: "acoustic->tool_wear", source: "acoustic_emission_db", target: "tool_wear_microns", weight: 0.64, abs_weight: 0.64, direction: "positive", correlation: 0.71, p_value: 0.0001, confidence_pct: 97.8 },
      { id: "vibration->tool_wear", source: "vibration_rms_g", target: "tool_wear_microns", weight: 0.58, abs_weight: 0.58, direction: "positive", correlation: 0.66, p_value: 0.0001, confidence_pct: 96.0 }
    ]
  };
}

function getMockDML(treatment, outcome) {
  return {
    treatment,
    outcome,
    ate_theta: -0.0412,
    std_error: 0.0064,
    z_statistic: -6.438,
    p_value: 1.2e-10,
    is_statistically_significant: true,
    ci_95_lower: -0.0537,
    ci_95_upper: -0.0287,
    effect_interpretation: `A 1-unit increase in '${treatment}' causally reduces '${outcome}' by 0.0412 units on average (p < 0.001, Neyman-Orthogonal Double ML estimate).`,
    sample_size: 1200,
    heterogeneity_deciles: [
      { decile: "D1", effect: -0.062, lower: -0.075, upper: -0.049 },
      { decile: "D2", effect: -0.056, lower: -0.069, upper: -0.043 },
      { decile: "D3", effect: -0.049, lower: -0.062, upper: -0.036 },
      { decile: "D4", effect: -0.044, lower: -0.057, upper: -0.031 },
      { decile: "D5", effect: -0.041, lower: -0.054, upper: -0.028 },
      { decile: "D6", effect: -0.038, lower: -0.051, upper: -0.025 },
      { decile: "D7", effect: -0.034, lower: -0.047, upper: -0.021 },
      { decile: "D8", effect: -0.031, lower: -0.044, upper: -0.018 },
      { decile: "D9", effect: -0.028, lower: -0.041, upper: -0.015 },
      { decile: "D10", effect: -0.022, lower: -0.035, upper: -0.009 }
    ]
  };
}

function getMockCounterfactual(sensor_state, target_risk) {
  return {
    original_risk: 0.842,
    target_risk: target_risk,
    counterfactual_risk: 0.048,
    risk_reduction_pct: 94.3,
    is_already_safe: false,
    total_features_changed: 2,
    feasibility_score: 92.5,
    recommended_actions: [
      {
        feature: "coolant_pressure_bar",
        label: "Coolant Pressure Bar",
        current_val: 18.5,
        recommended_val: 52.0,
        delta: 33.5,
        pct_change: 181.1,
        direction: "INCREASE",
        effort_rating: "MEDIUM",
        action_text: "INCREASE coolant pressure from 18.50 bar to 52.00 bar (+181.1%)"
      },
      {
        feature: "lubricant_flow_lpm",
        label: "Lubricant Flow Lpm",
        current_val: 1.1,
        recommended_val: 3.2,
        delta: 2.1,
        pct_change: 190.9,
        direction: "INCREASE",
        effort_rating: "LOW",
        action_text: "INCREASE lubricant flow from 1.10 L/min to 3.20 L/min (+190.9%)"
      }
    ],
    counterfactual_vector: {
      ambient_temp_c: 26.4,
      spindle_speed_rpm: 9500.0,
      feed_rate_mmpm: 1400.0,
      coolant_pressure_bar: 52.0,
      lubricant_flow_lpm: 3.2,
      bearing_temp_c: 48.2,
      vibration_rms_g: 0.85,
      acoustic_emission_db: 49.0,
      tool_wear_microns: 45.0
    }
  };
}

function getMockConformal() {
  const intervals = [];
  for (let i = 0; i < 40; i++) {
    const pt = 320 - i * 4.5 + Math.sin(i / 2) * 5;
    intervals.push({
      index: i,
      point_prediction: Number(pt.toFixed(1)),
      ci_90_lower: Number((pt - 8.2).toFixed(1)),
      ci_90_upper: Number((pt + 8.2).toFixed(1)),
      ci_95_lower: Number((pt - 11.5).toFixed(1)),
      ci_95_upper: Number((pt + 11.5).toFixed(1)),
      ci_99_lower: Number((pt - 16.8).toFixed(1)),
      ci_99_upper: Number((pt + 16.8).toFixed(1))
    });
  }
  return {
    intervals,
    calibration_radii: { 90: 8.2, 95: 11.5, 99: 16.8 },
    n_calibration_samples: 400
  };
}
