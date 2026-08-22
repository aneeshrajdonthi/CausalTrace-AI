import React, { useState, useEffect } from 'react';
import { Zap, CheckCircle2, TrendingUp, HelpCircle, Activity, BarChart2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import { estimateTreatmentEffect, fetchFeatures } from '../services/api';

export default function TreatmentEffectView() {
  const [featureNames, setFeatureNames] = useState([]);
  const [treatment, setTreatment] = useState('coolant_pressure_bar');
  const [outcome, setOutcome] = useState('vibration_rms_g');
  const [modelType, setModelType] = useState('gradient_boosting');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadFeatures();
    runDML();
  }, []);

  const loadFeatures = async () => {
    const data = await fetchFeatures();
    if (data?.feature_names) {
      setFeatureNames(data.feature_names);
    }
  };

  const runDML = async () => {
    setLoading(true);
    try {
      const res = await estimateTreatmentEffect(treatment, outcome, modelType);
      setResult(res);
    } catch (err) {
      console.error("DML Estimation error", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
      {/* Left Panel: Configuration & Mathematical ATE Summary */}
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Zap size={18} color="var(--accent-amber)" />
            Double Machine Learning (DML) Treatment Estimator
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
            Estimates unconfounded Average Treatment Effects (ATE) using Chernozhukov Neyman-orthogonal scores &amp; K-Fold Cross-Fitting.
          </p>
        </div>

        {/* Treatment & Outcome Selection */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
              Actionable Treatment (D):
            </label>
            <select
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.06)',
                color: '#ffffff',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '0.5rem',
                fontSize: '0.82rem',
                outline: 'none'
              }}
            >
              {featureNames.map(f => (
                <option key={f} value={f}>{f.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
              Target Outcome (Y):
            </label>
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.06)',
                color: '#ffffff',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '0.5rem',
                fontSize: '0.82rem',
                outline: 'none'
              }}
            >
              {featureNames.map(f => (
                <option key={f} value={f}>{f.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Base Learner Type & Action */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Nuisance Learner:</span>
            <select
              value={modelType}
              onChange={(e) => setModelType(e.target.value)}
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
              <option value="gradient_boosting">Gradient Boosting (Default)</option>
              <option value="random_forest">Random Forest</option>
              <option value="ridge">L2 Regularized Ridge</option>
            </select>
          </div>

          <button
            onClick={runDML}
            disabled={loading}
            className="btn btn-primary"
            style={{ padding: '0.45rem 0.95rem', fontSize: '0.8rem' }}
          >
            <span>{loading ? 'Cross-Fitting...' : 'Estimate Causal ATE'}</span>
          </button>
        </div>

        {/* Statistical ATE Results */}
        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.5rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Average Treatment Effect (θ)</p>
                <p className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: result.ate_theta < 0 ? 'var(--accent-rose)' : 'var(--accent-emerald)' }}>
                  {result.ate_theta}
                </p>
                <span className="badge badge-cyan" style={{ marginTop: '0.2rem', fontSize: '0.65rem' }}>
                  Standard Err: ±{result.std_error}
                </span>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Z-Score &amp; p-value</p>
                <p className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#f8fafc' }}>
                  {result.z_statistic}
                </p>
                <span className="badge badge-emerald" style={{ marginTop: '0.2rem', fontSize: '0.65rem' }}>
                  p = {result.p_value}
                </span>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>95% Confidence Bounds</p>
                <p className="mono" style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--accent-amber)', marginTop: '0.35rem' }}>
                  [{result.ci_95_lower}, {result.ci_95_upper}]
                </p>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Asymptotic Normal</span>
              </div>
            </div>

            {/* Plain-English Interpretation */}
            <div style={{ background: 'rgba(16, 185, 129, 0.06)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
              <p style={{ fontSize: '0.8rem', color: '#34d399', lineHeight: 1.5, fontWeight: 500 }}>
                💡 <strong>Causal Finding:</strong> {result.effect_interpretation}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Right Panel: Heterogeneous Treatment Effects (CATE Deciles) */}
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <BarChart2 size={18} color="var(--accent-cyan)" />
              CATE Heterogeneity Distribution (R-Learner)
            </h3>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Treatment effect variability across observational subgroups (deciles D1 to D10).
            </p>
          </div>
        </div>

        {result?.heterogeneity_deciles && (
          <div style={{ width: '100%', height: '280px', marginTop: '0.5rem' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.heterogeneity_deciles} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="decile" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '8px', fontSize: '0.75rem' }}
                  formatter={(val) => [`${val} effect units`, 'CATE']}
                />
                <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />
                <Bar dataKey="effect" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <p>
            <strong>Why this matters:</strong> Standard regressions suffer from regularization shrinkage bias. DML isolates true causal sensitivity, showing whether the control effect is uniform or concentrated in specific operational regimes.
          </p>
        </div>
      </div>
    </div>
  );
}
