import React, { useState, useEffect } from 'react';
import { Activity, AlertOctagon, CheckCircle2, Flame, Wrench, ShieldAlert, RotateCcw, AlertTriangle } from 'lucide-react';
import { injectFault, clearFault } from '../services/api';

export default function LiveTelemetryStream({ liveTelemetry, activeFault }) {
  const [injecting, setInjecting] = useState(false);

  const faults = [
    { id: 'coolant_leak', label: 'Coolant Line Leak', icon: AlertOctagon, desc: 'Drops pressure to 8 bar, triggers rapid thermal accumulation.' },
    { id: 'bearing_imbalance', label: 'Spindle Bearing Imbalance', icon: Wrench, desc: 'Spikes RMS vibration to 4.5g & acoustic emission to 90dB.' },
    { id: 'lubricant_clog', label: 'Lubricant Channel Clog', icon: Flame, desc: 'Starves bearing lubrication, inducing friction escalation.' },
    { id: 'thermal_runaway', label: 'Extreme Thermal Runaway', icon: ShieldAlert, desc: 'Simulates cascading bearing overheating (>95°C).' }
  ];

  const handleInject = async (faultId) => {
    setInjecting(true);
    await injectFault(faultId, 1.2);
    setInjecting(false);
  };

  const handleClear = async () => {
    setInjecting(true);
    await clearFault();
    setInjecting(false);
  };

  const t = liveTelemetry || {
    ambient_temp_c: 24.2,
    spindle_speed_rpm: 9500,
    feed_rate_mmpm: 1400,
    coolant_pressure_bar: 48.0,
    lubricant_flow_lpm: 2.8,
    bearing_temp_c: 54.2,
    vibration_rms_g: 1.25,
    acoustic_emission_db: 62.4,
    tool_wear_microns: 48.0,
    degradation_risk: 0.042,
    remaining_useful_life_hrs: 385.0,
    status: 'HEALTHY'
  };

  const isCritical = t.degradation_risk > 0.60;
  const isWarning = t.degradation_risk > 0.30 && !isCritical;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem' }}>
      {/* Sensor Metric Grid */}
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Activity size={18} color="var(--accent-emerald)" />
              Industrial Telemetry &amp; SCM Sensor Feed
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Live 1.25 Hz WebSocket stream from CNC high-speed machining center.
            </p>
          </div>

          <span className={`badge ${isCritical ? 'badge-rose' : (isWarning ? 'badge-amber' : 'badge-emerald')}`} style={{ fontSize: '0.8rem' }}>
            <span className={`pulse-dot ${isCritical ? 'pulse-dot-red' : ''}`}></span>
            {t.status} RISK ({(t.degradation_risk * 100).toFixed(1)}%)
          </span>
        </div>

        {/* Primary Gauges */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Vibration RMS</span>
            <p className="mono" style={{ fontSize: '1.4rem', fontWeight: 800, color: t.vibration_rms_g > 3.0 ? 'var(--accent-rose)' : 'var(--accent-emerald)' }}>
              {t.vibration_rms_g} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>g</span>
            </p>
            <div style={{ width: '100%', height: '4px', background: '#1e293b', borderRadius: '2px', marginTop: '0.4rem', overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, (t.vibration_rms_g / 6.0) * 100)}%`, height: '100%', background: t.vibration_rms_g > 3.0 ? '#f43f5e' : '#10b981' }}></div>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Bearing Temp</span>
            <p className="mono" style={{ fontSize: '1.4rem', fontWeight: 800, color: t.bearing_temp_c > 75 ? 'var(--accent-rose)' : 'var(--accent-cyan)' }}>
              {t.bearing_temp_c} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>°C</span>
            </p>
            <div style={{ width: '100%', height: '4px', background: '#1e293b', borderRadius: '2px', marginTop: '0.4rem', overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, (t.bearing_temp_c / 100.0) * 100)}%`, height: '100%', background: t.bearing_temp_c > 75 ? '#f43f5e' : '#06b6d4' }}></div>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Remaining Useful Life</span>
            <p className="mono" style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent-amber)' }}>
              {t.remaining_useful_life_hrs} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>hrs</span>
            </p>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Conformal 95% Bound</span>
          </div>
        </div>

        {/* Secondary Sensor Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', fontSize: '0.8rem' }}>
          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block' }}>Coolant Pressure</span>
            <strong className="mono" style={{ fontSize: '0.95rem' }}>{t.coolant_pressure_bar} bar</strong>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block' }}>Lubricant Flow</span>
            <strong className="mono" style={{ fontSize: '0.95rem' }}>{t.lubricant_flow_lpm} L/min</strong>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block' }}>Spindle Speed</span>
            <strong className="mono" style={{ fontSize: '0.95rem' }}>{t.spindle_speed_rpm} RPM</strong>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block' }}>Acoustic Emission</span>
            <strong className="mono" style={{ fontSize: '0.95rem' }}>{t.acoustic_emission_db} dB</strong>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block' }}>Tool Cumulative Wear</span>
            <strong className="mono" style={{ fontSize: '0.95rem' }}>{t.tool_wear_microns} µm</strong>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block' }}>Ambient Room Temp</span>
            <strong className="mono" style={{ fontSize: '0.95rem' }}>{t.ambient_temp_c} °C</strong>
          </div>
        </div>
      </div>

      {/* Fault Injection Matrix */}
      <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertTriangle size={18} color="var(--accent-rose)" />
              Causal Fault Injection Matrix
            </h3>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Simulate physical failure modes to observe upstream-to-downstream DAG propagation.
            </p>
          </div>

          {activeFault && (
            <button onClick={handleClear} className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}>
              <RotateCcw size={12} /> Clear Faults
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {faults.map(f => {
            const Icon = f.icon;
            const isCurrent = activeFault === f.id;
            return (
              <div
                key={f.id}
                style={{
                  background: isCurrent ? 'rgba(244, 63, 94, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                  border: isCurrent ? '1px solid var(--accent-rose)' : '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Icon size={16} color={isCurrent ? 'var(--accent-rose)' : 'var(--accent-amber)'} />
                    <strong style={{ fontSize: '0.85rem', color: isCurrent ? '#fb7185' : '#f8fafc' }}>{f.label}</strong>
                  </div>
                  <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                    {f.desc}
                  </p>
                </div>

                <button
                  onClick={() => handleInject(f.id)}
                  disabled={injecting || isCurrent}
                  className={`btn ${isCurrent ? 'btn-danger' : 'btn-secondary'}`}
                  style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', flexShrink: 0 }}
                >
                  {isCurrent ? 'Active Shock' : 'Inject Shock'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
