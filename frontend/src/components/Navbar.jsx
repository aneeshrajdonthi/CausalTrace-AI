import React from 'react';
import { GitBranch, Activity, Sliders, ShieldCheck, Zap, Server, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, liveStatus, activeFault }) {
  const tabs = [
    { id: 'dag', label: 'Causal DAG Discovery', icon: GitBranch },
    { id: 'whatif', label: 'What-If & Prescriptive AI', icon: Sliders },
    { id: 'dml', label: 'Double ML (Causal Effects)', icon: Zap },
    { id: 'conformal', label: 'Conformal Uncertainty', icon: ShieldCheck },
    { id: 'telemetry', label: 'Live Industrial Stream', icon: Activity },
  ];

  return (
    <header className="navbar-container" style={{
      borderBottom: '1px solid var(--border-subtle)',
      background: 'rgba(9, 10, 15, 0.85)',
      backdropFilter: 'blur(12px)',
      position: 'sticky',
      top: 0,
      zIndex: 50,
      padding: '0.85rem 1.5rem'
    }}>
      <div style={{
        maxWidth: '1440px',
        margin: '0 auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            background: 'linear-gradient(135deg, #10b981 0%, #06b6d4 100%)',
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 15px rgba(16, 185, 129, 0.4)'
          }}>
            <GitBranch size={22} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h1 style={{ fontSize: '1.2rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#ffffff' }}>
                CausalTrace <span style={{ color: 'var(--accent-emerald)' }}>AI</span>
              </h1>
              <span className="badge badge-emerald">v1.0 OS</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Causal Machine Learning & Prescriptive Root-Cause Engine
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', background: 'rgba(255, 255, 255, 0.03)', padding: '0.25rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.5rem 0.85rem',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  background: isActive ? 'rgba(16, 185, 129, 0.18)' : 'transparent',
                  color: isActive ? '#34d399' : 'var(--text-secondary)',
                  borderBottom: isActive ? '2px solid var(--accent-emerald)' : '2px solid transparent'
                }}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* System Telemetry & Status HUD */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {activeFault ? (
            <span className="badge badge-rose" style={{ animation: 'pulseGlow 1.5s infinite' }}>
              <AlertTriangle size={13} /> Fault: {activeFault.replace('_', ' ')}
            </span>
          ) : (
            <span className="badge badge-emerald">
              <span className="pulse-dot"></span> System Nominal
            </span>
          )}

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.35rem 0.75rem',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.75rem',
            color: 'var(--text-secondary)'
          }}>
            <Server size={13} color="var(--accent-cyan)" />
            <span>FastAPI + Polars</span>
          </div>
        </div>
      </div>
    </header>
  );
}
