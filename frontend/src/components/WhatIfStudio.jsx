import React, { useState, useEffect } from 'react';
import { Sliders, Zap, CheckCircle2, ArrowRight, TrendingDown, AlertTriangle, ShieldCheck, Sparkles } from 'lucide-react';
import { getCounterfactualRecommendation, fetchFeatures } from '../services/api';

export default function WhatIfStudio() {
  const [features, setFeatures] = useState({});
  const [sliderValues, setSliderValues] = useState({
    spindle_speed_rpm: 12500,
    feed_rate_mmpm: 2100,
    coolant_pressure_bar: 22.0,
    lubricant_flow_lpm: 1.2,
    ambient_temp_c: 28.5,
    bearing_temp_c: 78.0,
    vibration_rms_g: 3.4,
    acoustic_emission_db: 82.0,
    tool_wear_microns: 110.0
  });
  const [targetRisk, setTargetRisk] = useState(0.06);
  const [cfResult, setCfResult] = useState(null);
  const [optimizing, setOptimizing] = useState(false);

  useEffect(() => {
    loadFeatureConfig();
    runOptimization();
  }, []);

  const loadFeatureConfig = async () => {
    const data = await fetchFeatures();
    if (data?.features) setFeatures(data.features);
  };

  const handleSliderChange = (feature, val) => {
    setSliderValues(prev => ({ ...prev, [feature]: parseFloat(val) }));
  };

  const runOptimization = async () => {
    setOptimizing(true);
    try {
      const res = await getCounterfactualRecommendation(sliderValues, targetRisk);
      setCfResult(res);
    } catch (err) {
      console.error("Counterfactual error", err);
    } finally {
      setOptimizing(false);
    }
  };

  const applyRecommendedChanges = () => {
    if (cfResult?.counterfactual_vector) {
      setSliderValues(prev => ({
        ...prev,
        ...cfResult.counterfactual_vector
      }));
      runOptimization();
    }
  };

  const actionableList = [
    'spindle_speed_rpm',
    'feed_rate_mmpm',
    'coolant_pressure_bar',
    'lubricant_flow_lpm'
  ];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem' }}>
      {/* Left Column: Interactive Parameter Sliders */}
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sliders size={18} color="var(--accent-emerald)" />
              What-If Counterfactual Sandbox
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Adjust live machine parameters to evaluate simulated risk or trigger automated prescriptive optimization.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target Safe Risk:</span>
            <select
              value={targetRisk}
              onChange={(e) => setTargetRisk(parseFloat(e.target.value))}
              style={{
                background: 'rgba(255,255,255,0.06)',
                color: '#ffffff',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '0.35rem 0.65rem',
                fontSize: '0.8rem',
                outline: 'none'
              }}
            >
              <option value="0.03">Strict (3% Risk)</option>
              <option value="0.06">Standard (6% Risk)</option>
              <option value="0.10">Relaxed (10% Risk)</option>
            </select>

            <button
              onClick={runOptimization}
              disabled={optimizing}
              className="btn btn-primary"
              style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem' }}
            >
              <Sparkles size={14} />
              <span>{optimizing ? 'Optimizing...' : 'Solve Counterfactual'}</span>
            </button>
          </div>
        </div>

        {/* Actionable Controls Group */}
        <div>
          <h3 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent-cyan)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            ⚙️ Actionable Operator Controls
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            {actionableList.map(key => {
              const def = features[key] || { min: 0, max: 100, unit: '' };
              const val = sliderValues[key] ?? 50;
              return (
                <div key={key} style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{key.replace(/_/g, ' ').toUpperCase()}</span>
                    <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--accent-emerald)', fontWeight: 700 }}>
                      {val} {def.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={def.min}
                    max={def.max}
                    step={(def.max - def.min) / 100}
                    value={val}
                    onChange={(e) => handleSliderChange(key, e.target.value)}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    <span>{def.min} {def.unit}</span>
                    <span>{def.max} {def.unit}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Environmental / State Sensors (Confounders & Intermediate States) */}
        <div>
          <h3 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            📊 Observational Sensor States (Derived / Confounders)
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
            {['bearing_temp_c', 'vibration_rms_g', 'acoustic_emission_db'].map(key => {
              const def = features[key] || { min: 0, max: 100, unit: '' };
              const val = sliderValues[key] ?? 50;
              return (
                <div key={key} style={{ background: 'rgba(255,255,255,0.01)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.25rem' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{key.replace(/_/g, ' ')}</span>
                    <span className="mono" style={{ fontWeight: 600 }}>{val} {def.unit}</span>
                  </div>
                  <input
                    type="range"
                    min={def.min}
                    max={def.max}
                    step={(def.max - def.min) / 100}
                    value={val}
                    onChange={(e) => handleSliderChange(key, e.target.value)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Prescriptive Optimization Results */}
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Zap size={18} color="var(--accent-amber)" />
          Prescriptive Intervention Solver
        </h3>

        {cfResult && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Risk Gauge Before vs After */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div style={{ background: 'rgba(244, 63, 94, 0.08)', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(244, 63, 94, 0.25)' }}>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Current Failure Risk</p>
                <p className="mono" style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--accent-rose)' }}>
                  {(cfResult.original_risk * 100).toFixed(1)}%
                </p>
                <span className="badge badge-rose" style={{ marginTop: '0.25rem' }}>
                  <AlertTriangle size={11} /> High Degradation
                </span>
              </div>

              <div style={{ background: 'rgba(16, 185, 129, 0.08)', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Optimized Prescriptive Risk</p>
                <p className="mono" style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--accent-emerald)' }}>
                  {(cfResult.counterfactual_risk * 100).toFixed(1)}%
                </p>
                <span className="badge badge-emerald" style={{ marginTop: '0.25rem' }}>
                  <ShieldCheck size={11} /> Safe Envelope
                </span>
              </div>
            </div>

            {/* Feasibility & Sparsity Score */}
            <div style={{ display: 'flex', justifyContent: 'space-between', background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
              <div>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Feasibility Score</p>
                <p className="mono" style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                  {cfResult.feasibility_score}%
                </p>
              </div>
              <div>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Controls Altered</p>
                <p className="mono" style={{ fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>
                  {cfResult.total_features_changed} knobs (Sparse)
                </p>
              </div>
              <div>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Net Risk Drop</p>
                <p className="mono" style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                  -{cfResult.risk_reduction_pct}%
                </p>
              </div>
            </div>

            {/* Prescriptive Step-by-Step Guidance */}
            <div>
              <p style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                RECOMMENDED OPERATIONAL ACTIONS:
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {cfResult.recommended_actions?.map((act, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: 'rgba(255, 255, 255, 0.03)',
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span className={`badge ${act.direction === 'INCREASE' ? 'badge-emerald' : 'badge-rose'}`} style={{ fontSize: '0.65rem' }}>
                          {act.direction}
                        </span>
                        <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{act.label}</span>
                      </div>
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                        {act.current_val} <ArrowRight size={11} style={{ display: 'inline', verticalAlign: 'middle' }} /> <strong style={{ color: '#ffffff' }}>{act.recommended_val}</strong> ({act.pct_change > 0 ? `+${act.pct_change}` : act.pct_change}%)
                      </p>
                    </div>

                    <span className={`badge ${act.effort_rating === 'LOW' ? 'badge-emerald' : 'badge-amber'}`} style={{ fontSize: '0.68rem' }}>
                      {act.effort_rating} Effort
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* One-Click Apply Action */}
            <button
              onClick={applyRecommendedChanges}
              className="btn btn-secondary"
              style={{ width: '100%', marginTop: '0.5rem' }}
            >
              <CheckCircle2 size={15} color="var(--accent-emerald)" />
              <span>Apply Recommended Vector to Sliders</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
