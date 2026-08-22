import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import DAGVisualizer from './components/DAGVisualizer';
import WhatIfStudio from './components/WhatIfStudio';
import TreatmentEffectView from './components/TreatmentEffectView';
import ConformalBandChart from './components/ConformalBandChart';
import LiveTelemetryStream from './components/LiveTelemetryStream';
import { createTelemetryWebSocket } from './services/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('dag');
  const [liveTelemetry, setLiveTelemetry] = useState(null);
  const [activeFault, setActiveFault] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);

  useEffect(() => {
    const ws = createTelemetryWebSocket(
      (data) => {
        if (data?.telemetry) {
          setLiveTelemetry(data.telemetry);
          setActiveFault(data.telemetry.active_fault);
          setWsConnected(true);
        }
      },
      () => {
        setWsConnected(false);
      }
    );

    return () => {
      if (ws && ws.close) ws.close();
    };
  }, []);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        liveStatus={wsConnected ? 'connected' : 'mock'}
        activeFault={activeFault}
      />

      <main style={{ flex: 1, maxWidth: '1440px', width: '100%', margin: '0 auto', padding: '1.75rem 1.5rem' }}>
        {activeTab === 'dag' && <DAGVisualizer />}
        {activeTab === 'whatif' && <WhatIfStudio />}
        {activeTab === 'dml' && <TreatmentEffectView />}
        {activeTab === 'conformal' && <ConformalBandChart />}
        {activeTab === 'telemetry' && <LiveTelemetryStream liveTelemetry={liveTelemetry} activeFault={activeFault} />}
      </main>

      <footer style={{
        borderTop: '1px solid var(--border-subtle)',
        background: 'rgba(9, 10, 15, 0.95)',
        padding: '1.25rem 1.5rem',
        marginTop: 'auto',
        fontSize: '0.8rem',
        color: 'var(--text-muted)'
      }}>
        <div style={{ maxWidth: '1440px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <strong style={{ color: 'var(--text-secondary)' }}>CausalTrace AI</strong> — Open-Source Causal ML &amp; Prescriptive Root-Cause Platform
          </div>
          <div style={{ display: 'flex', gap: '1.25rem' }}>
            <span>Author: <strong style={{ color: 'var(--accent-emerald)' }}>Aneesh Raj Donthi</strong></span>
            <span>Stack: <strong style={{ color: '#ffffff' }}>FastAPI • PyTorch • Polars • React</strong></span>
            <span>License: <strong style={{ color: '#ffffff' }}>MIT</strong></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
