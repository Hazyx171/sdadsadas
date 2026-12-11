import React, { useState, useEffect } from 'react';
import { OverlayEditor } from './components/OverlayEditor';
import { Scheduler } from './components/Scheduler';
import { VideoPlayer } from './components/VideoPlayer';
import { AnalyticsChart } from './components/AnalyticsChart';
import axios from 'axios';

function App() {
  const [streams, setStreams] = useState([]);
  const [overlay, setOverlay] = useState('');

  useEffect(() => {
    // Load current overlay
    axios.get('/api/overlay')
      .then(res => setOverlay(res.data || ''))
      .catch(err => console.error('Failed to load overlay:', err));

    // Load streams list
    const loadStreams = () => {
      axios.get('/api/streams')
        .then(res => setStreams(res.data || []))
        .catch(err => console.error('Failed to load streams:', err));
    };
    loadStreams();
    const interval = setInterval(loadStreams, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ fontFamily: 'Arial, sans-serif', maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      <h1>IRLToolkit Dashboard</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '40px' }}>
        <div style={{ background: '#f5f5f5', padding: '20px', borderRadius: '8px' }}>
          <h2>Stream Monitor</h2>
          {streams.length === 0 ? (
            <p>No active streams.</p>
          ) : (
            streams.map(s => (
              <div key={s.key} style={{ marginBottom: '10px', padding: '10px', background: '#fff', border: '1px solid #ddd', borderRadius: '4px' }}>
                <strong>Stream:</strong> {s.key}<br />
                <strong>Viewers:</strong> {s.viewers}<br />
                <strong>Uptime:</strong> {Math.floor(s.uptime / 1000)}s<br />
                <strong>Data:</strong> {(s.bytes / 1024 / 1024).toFixed(2)} MB<br />
                <strong>HLS:</strong> <a href={s.hlsUrl} target="_blank" rel="noopener noreferrer">{s.hlsUrl}</a>
              </div>
            ))
          )}
        </div>

        <div style={{ background: '#f5f5f5', padding: '20px', borderRadius: '8px' }}>
          <h2>Live Preview</h2>
          <p>Enter HLS URL to preview a stream:</p>
          <VideoPlayer src="" />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        <OverlayEditor />
        <Scheduler />
      </div>

      <div style={{ marginTop: '40px', background: '#f5f5f5', padding: '20px', borderRadius: '8px' }}>
        <h2>Analytics</h2>
        <AnalyticsChart data={{ labels: [], datasets: [] }} />
      </div>
    </div>
  );
}

export default App;