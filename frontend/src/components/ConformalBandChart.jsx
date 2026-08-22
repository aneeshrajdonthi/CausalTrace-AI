import React, { useState, useEffect } from 'react';
import { ShieldCheck, Activity, Info, CheckCircle2, TrendingUp } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Area, ComposedChart } from 'recharts';
import { fetchConformalBounds } from '../services/api';

export default function ConformalBandChart() {
  const [data, setData] = useState([]);
  const [radii, setRadii] = useState({ 90: 8.2, 95: 11.5, 99: 16.8 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadConformalData();
  }, []);

  const loadConformalData = async () => {
    setLoading(true);
    try {
      const res = await fetchConformalBounds();
      if (res?.intervals) {
        setData(res.intervals);
        setRadii(res.calibration_radii || { 90: 8.2, 95: 11.5, 99: 16.8 });
      }
    } catch (err) {
      console.error("Conformal load error", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Top Banner & Formula Explanation */}
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={20} color="var(--accent-emerald)" />
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
              Distribution-Free Conformal Prediction Bounds
            </h2>
            <span className="badge badge-emerald">Finite-Sample Guaranteed</span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Guarantees that ground-truth machine Remaining Useful Life (RUL) falls inside the interval with probability <span className="mono">P(Y ∈ C(X)) ≥ 1 - α</span>, without Gaussian normality assumptions.
          </p>
        </div>

        {/* Quantile Radii HUD */}
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.5rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>90% Coverage Margin</span>
            <p className="mono" style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>±{radii[90]} hrs</p>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.5rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>95% Coverage Margin</span>
            <p className="mono" style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-emerald)' }}>±{radii[95]} hrs</p>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.5rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>99% Coverage Margin</span>
            <p className="mono" style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-amber)' }}>±{radii[99]} hrs</p>
          </div>
        </div>
      </div>

      {/* Main Chart Area */}
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700 }}>
            Remaining Useful Life (RUL) Trajectory with 95% &amp; 99% Conformal Envelopes
          </h3>
          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.75rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '3px', background: '#10b981', display: 'inline-block' }}></span> Point Prediction
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '8px', background: 'rgba(16, 185, 129, 0.25)', display: 'inline-block' }}></span> 95% Confidence Band
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '8px', background: 'rgba(6, 182, 212, 0.15)', display: 'inline-block' }}></span> 99% Confidence Band
            </span>
          </div>
        </div>

        <div style={{ width: '100%', height: '360px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 10, right: 15, left: -15, bottom: 0 }}>
              <XAxis dataKey="index" stroke="#64748b" fontSize={11} label={{ value: 'Simulation Test Sample Index', position: 'insideBottomRight', offset: -5, fill: '#64748b', fontSize: 10 }} />
              <YAxis stroke="#64748b" fontSize={11} domain={['auto', 'auto']} label={{ value: 'RUL (Hours)', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 10 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '8px', fontSize: '0.75rem' }}
                formatter={(val, name) => [`${val} hrs`, name]}
              />
              {/* 99% Confidence Band */}
              <Area type="monotone" dataKey="ci_99_upper" stroke="none" fill="#06b6d4" fillOpacity={0.12} name="99% Upper Bound" />
              <Area type="monotone" dataKey="ci_99_lower" stroke="none" fill="#06b6d4" fillOpacity={0.12} name="99% Lower Bound" />
              {/* 95% Confidence Band */}
              <Area type="monotone" dataKey="ci_95_upper" stroke="none" fill="#10b981" fillOpacity={0.25} name="95% Upper Bound" />
              <Area type="monotone" dataKey="ci_95_lower" stroke="none" fill="#10b981" fillOpacity={0.25} name="95% Lower Bound" />
              {/* Point Forecast */}
              <Line type="monotone" dataKey="point_prediction" stroke="#10b981" strokeWidth={2.5} dot={false} name="Expected RUL" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
