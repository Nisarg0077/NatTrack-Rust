import { useState, useEffect } from 'react';
import { TauriClient } from '../services/tauri';
import type { DashboardPayload, SystemInfo } from '../types/telemetry';

export default function App() {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    // Detect system info & initial telemetry
    TauriClient.getSystemInfo().then(setSystemInfo);
    TauriClient.getDashboard().then(setDashboard);

    const interval = setInterval(() => {
      TauriClient.getRealtime().then((speed) => {
        setDashboard((prev) => (prev ? { ...prev, speed } : prev));
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.className = next === 'dark' ? 'theme-dark' : 'theme-light';
  };

  return (
    <div className="flex flex-col h-screen w-screen p-6 overflow-hidden">
      <header className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">NetTrack</h1>
          <p className="text-sm opacity-70">
            {systemInfo ? `${systemInfo.engine_backend} (${systemInfo.platform})` : 'Initializing engine...'}
          </p>
        </div>
        <button
          onClick={toggleTheme}
          className="glass-panel px-4 py-2 rounded-squircle-sm text-xs font-semibold glass-interactive"
        >
          {theme === 'dark' ? '🌙 Dark Obsidian' : '☀️ Slate Porcelain'}
        </button>
      </header>

      <main className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel p-6 rounded-squircle-lg flex flex-col justify-between">
          <span className="text-xs uppercase tracking-wider opacity-60">Download Throughput</span>
          <div className="text-4xl font-extrabold text-ios-blue my-2">
            {dashboard ? `${(dashboard.speed.current_rx_bps / 8 / 1024).toFixed(1)} KB/s` : '0.0 KB/s'}
          </div>
          <span className="text-xs opacity-50">
            Peak: {dashboard ? `${(dashboard.speed.peak_rx_bps / 8 / 1024).toFixed(1)} KB/s` : '0.0 KB/s'}
          </span>
        </div>

        <div className="glass-panel p-6 rounded-squircle-lg flex flex-col justify-between">
          <span className="text-xs uppercase tracking-wider opacity-60">Upload Throughput</span>
          <div className="text-4xl font-extrabold text-ios-green my-2">
            {dashboard ? `${(dashboard.speed.current_tx_bps / 8 / 1024).toFixed(1)} KB/s` : '0.0 KB/s'}
          </div>
          <span className="text-xs opacity-50">
            Peak: {dashboard ? `${(dashboard.speed.peak_tx_bps / 8 / 1024).toFixed(1)} KB/s` : '0.0 KB/s'}
          </span>
        </div>
      </main>
    </div>
  );
}
