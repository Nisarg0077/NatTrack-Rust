// =============================================================================
//  NetTrack Rust — Apple Liquid Glass Application Controller
// =============================================================================

const AppState = {
  currentTab: 'overview',
  currentFilter: 'today',
  currentSort: 'total',
  searchQuery: '',
  dashboardData: null,
  allApps: [],
  pollTimer: null,
};

// Utilities
function formatBytes(bytes) {
  if (bytes === 0 || !bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatSpeed(bps) {
  if (bps === 0 || !bps) return { val: '0.0', unit: 'B/s' };
  const k = 1024;
  if (bps >= k * k * k) return { val: (bps / (k * k * k)).toFixed(1), unit: 'GB/s' };
  if (bps >= k * k) return { val: (bps / (k * k)).toFixed(1), unit: 'MB/s' };
  if (bps >= k) return { val: (bps / k).toFixed(1), unit: 'KB/s' };
  return { val: bps.toFixed(0), unit: 'B/s' };
}

function showToast(msg, icon = '✓') {
  const toast = document.getElementById('toast');
  toast.querySelector('.toast-icon').textContent = icon;
  toast.querySelector('.toast-msg').textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// API Communication Layer (Supports Native Rust Embedded Server, Android WebView Bridge, and Tauri)
async function fetchApi(endpoint, options = {}) {
  try {
    // 1. If running inside Android Native App WebView
    if (window.NetTrackAndroidBridge) {
      if (endpoint === '/api/dashboard') {
        const raw = window.NetTrackAndroidBridge.getDashboard();
        return JSON.parse(raw);
      }
      if (endpoint.startsWith('/api/apps')) {
        const raw = window.NetTrackAndroidBridge.getAppUsages();
        return JSON.parse(raw);
      }
      if (endpoint.startsWith('/api/app/trend')) {
        const raw = window.NetTrackAndroidBridge.getAppTrend();
        return JSON.parse(raw);
      }
      if (endpoint.startsWith('/api/export')) {
        const raw = window.NetTrackAndroidBridge.exportReport();
        return JSON.parse(raw);
      }
    }

    // 2. If Tauri is active
    if (window.__TAURI__ && window.__TAURI__.core) {
      const cmd = endpoint.replace('/api/', '').replace('/', '_');
      return await window.__TAURI__.core.invoke(cmd, options.body ? JSON.parse(options.body) : {});
    }

    // 3. Default: Native Rust HTTP Server
    const res = await fetch(endpoint, options);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    // Fallback Mock Data if viewing UI statically without server
    return getFallbackData(endpoint);
  }
}

// Navigation Handler
function setupNavigation() {
  const switchTab = (tabId) => {
    AppState.currentTab = tabId;

    // Update Desktop Nav
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    // Update Mobile Nav
    document.querySelectorAll('.mobile-capsule-island .capsule-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    // Switch Panes
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === `pane-${tabId}`);
    });

    // Update Title
    const titles = {
      overview: 'Overview',
      apps: 'Applications',
      analytics: 'Analytics & Adapters',
      export: 'Export Center',
      settings: 'Settings',
    };
    document.getElementById('page-title').textContent = titles[tabId] || 'Overview';

    if (tabId === 'apps') loadAllApps();
    if (tabId === 'export') loadExportHistory();
  };

  document.querySelectorAll('[data-tab]').forEach(el => {
    el.addEventListener('click', () => switchTab(el.dataset.tab));
  });

  document.getElementById('btn-view-all-apps').addEventListener('click', () => switchTab('apps'));
}

// Telemetry Polling Loop
async function pollTelemetry() {
  const data = await fetchApi('/api/dashboard');
  if (!data) return;

  AppState.dashboardData = data;
  updateOverviewUI(data);
  updateAnalyticsUI(data);
}

function updateOverviewUI(data) {
  // 1. Live Speed
  const rxSpeed = formatSpeed(data.speed?.current_rx_bps || 0);
  const txSpeed = formatSpeed(data.speed?.current_tx_bps || 0);

  document.getElementById('live-rx-val').textContent = rxSpeed.val;
  document.getElementById('live-rx-unit').textContent = rxSpeed.unit;
  document.getElementById('live-tx-val').textContent = txSpeed.val;
  document.getElementById('live-tx-unit').textContent = txSpeed.unit;

  const peakRx = formatSpeed(data.speed?.peak_rx_bps || 0);
  const peakTx = formatSpeed(data.speed?.peak_tx_bps || 0);
  document.getElementById('peak-rx-val').textContent = `${peakRx.val} ${peakRx.unit}`;
  document.getElementById('peak-tx-val').textContent = `${peakTx.val} ${peakTx.unit}`;

  // Spark bar indicators
  const rxPct = Math.min(100, Math.max(8, (data.speed?.current_rx_bps / (data.speed?.peak_rx_bps || 1)) * 100));
  const txPct = Math.min(100, Math.max(8, (data.speed?.current_tx_bps / (data.speed?.peak_tx_bps || 1)) * 100));
  document.getElementById('rx-bar').style.width = `${rxPct}%`;
  document.getElementById('tx-bar').style.width = `${txPct}%`;

  // 2. Daily Summary
  const summary = data.daily_summary || {};
  document.getElementById('today-total-badge').textContent = formatBytes(summary.total_combined_bytes || 0);
  document.getElementById('today-rx-total').textContent = formatBytes(summary.total_rx_bytes || 0);
  document.getElementById('today-tx-total').textContent = formatBytes(summary.total_tx_bytes || 0);

  const peakH = summary.peak_hour !== undefined ? `${summary.peak_hour}:00` : '--';
  document.getElementById('today-peak-hour').textContent = peakH;

  const activeIface = data.active_interface || 'Wi-Fi MT7922';
  document.getElementById('today-active-iface').textContent = activeIface;
  document.getElementById('sidebar-adapter').textContent = activeIface;

  // 3. Top Apps Table
  renderAppList(document.getElementById('dashboard-app-list'), (data.top_apps || []).slice(0, 5), summary.total_combined_bytes);
}

function renderAppList(container, apps, totalCombined) {
  container.innerHTML = '';
  if (!apps || apps.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding: 20px; color: var(--text-secondary); font-size: 13px;">No active applications detected in this period.</div>`;
    return;
  }

  apps.forEach(app => {
    const row = document.createElement('div');
    row.className = 'app-item-row';
    const share = totalCombined > 0 ? ((app.total_bytes / totalCombined) * 100).toFixed(1) : '0.0';

    // App icon letter or icon
    const iconChar = app.app_name ? app.app_name.charAt(0).toUpperCase() : '⚡';

    row.innerHTML = `
      <div class="app-info-col">
        <div class="app-icon-box">${iconChar}</div>
        <div class="app-title-group">
          <span class="app-name">${app.app_name}</span>
          <span class="app-pkg">${app.package_name}</span>
        </div>
      </div>
      <div class="app-metrics-col">
        <div class="app-bandwidth-col">
          <span class="app-total-bytes">${formatBytes(app.total_bytes)}</span>
          <span class="app-rx-tx-sub">↓ ${formatBytes(app.rx_bytes)}  ↑ ${formatBytes(app.tx_bytes)}</span>
        </div>
        <span class="app-share-pill">${share}%</span>
      </div>
    `;

    row.addEventListener('click', () => openAppDetailModal(app));
    container.appendChild(row);
  });
}

// Applications Tab Explorer
async function loadAllApps() {
  const filter = AppState.currentFilter;
  const res = await fetchApi(`/api/apps?filter=${filter}`);
  AppState.allApps = res || [];
  filterAndRenderFullAppList();
}

function filterAndRenderFullAppList() {
  let apps = [...AppState.allApps];
  const q = AppState.searchQuery.toLowerCase().trim();

  if (q) {
    apps = apps.filter(a => a.app_name.toLowerCase().includes(q) || a.package_name.toLowerCase().includes(q));
  }

  // Sort
  apps.sort((a, b) => {
    if (AppState.currentSort === 'total') return b.total_bytes - a.total_bytes;
    if (AppState.currentSort === 'rx') return b.rx_bytes - a.rx_bytes;
    if (AppState.currentSort === 'tx') return b.tx_bytes - a.tx_bytes;
    if (AppState.currentSort === 'name') return a.app_name.localeCompare(b.app_name);
    return 0;
  });

  const total = apps.reduce((acc, a) => acc + a.total_bytes, 0);
  renderAppList(document.getElementById('full-app-list'), apps, total);
}

// App Detail Modal
async function openAppDetailModal(app) {
  document.getElementById('modal-app-name').textContent = app.app_name;
  document.getElementById('modal-app-pkg').textContent = app.package_name;
  document.getElementById('modal-rx').textContent = formatBytes(app.rx_bytes);
  document.getElementById('modal-tx').textContent = formatBytes(app.tx_bytes);
  document.getElementById('modal-total').textContent = formatBytes(app.total_bytes);
  document.getElementById('modal-conns').textContent = app.connection_count || 1;
  document.getElementById('modal-app-icon').textContent = app.app_name.charAt(0).toUpperCase();

  // Load 7-day trend
  const trend = await fetchApi(`/api/app/trend?package=${encodeURIComponent(app.package_name)}`);
  const sparkContainer = document.getElementById('modal-sparkline');
  sparkContainer.innerHTML = '';

  const maxVal = Math.max(...(trend || [1]), 1);
  (trend || [0,0,0,0,0,0,0]).forEach((val) => {
    const bar = document.createElement('div');
    bar.className = 'spark-day-bar';
    const pct = Math.max(6, (val / maxVal) * 100);
    bar.style.height = `${pct}%`;
    bar.title = formatBytes(val);
    sparkContainer.appendChild(bar);
  });

  document.getElementById('app-detail-modal').classList.add('open');
}

// Analytics 24h Histogram
function updateAnalyticsUI(data) {
  const hourly = data.daily_summary?.hourly_distribution || [];
  const container = document.getElementById('hourly-histogram');
  container.innerHTML = '';

  const maxH = Math.max(...hourly, 1);
  const peakHour = data.daily_summary?.peak_hour;

  hourly.forEach((val, h) => {
    const wrap = document.createElement('div');
    wrap.className = 'histo-bar-wrap';
    const bar = document.createElement('div');
    bar.className = `histo-bar ${h === peakHour ? 'peak' : ''}`;
    const pct = Math.max(4, (val / maxH) * 100);
    bar.style.height = `${pct}%`;
    bar.title = `${h}:00 - ${formatBytes(val)}`;
    wrap.appendChild(bar);
    container.appendChild(wrap);
  });

  // Hardware Interface Cards
  const ifaceList = document.getElementById('iface-list');
  ifaceList.innerHTML = '';
  (data.interfaces || []).filter(i => i.is_up || i.total_bytes > 0).forEach(iface => {
    const card = document.createElement('div');
    card.className = 'iface-card-item';
    card.innerHTML = `
      <div class="iface-top-row">
        <span class="iface-name">${iface.display_name}</span>
        <span class="tag-pill ${iface.is_up ? 'success-tag' : ''}">${iface.interface_type}</span>
      </div>
      <span class="iface-mac">MAC: ${iface.mac_address || 'N/A'}</span>
      <div class="iface-traffic-row">
        <span>↓ ${formatBytes(iface.rx_bytes)}</span>
        <span>↑ ${formatBytes(iface.tx_bytes)}</span>
        <span>Total: ${formatBytes(iface.total_bytes)}</span>
      </div>
    `;
    ifaceList.appendChild(card);
  });
}

// Export Handling
async function handleExport(format) {
  showToast(`Generating ${format.toUpperCase()} report...`, '⏳');
  const res = await fetchApi(`/api/export?format=${format}&filter=${AppState.currentFilter}`, { method: 'POST' });
  if (res && res.file_path) {
    showToast(`Saved to ${res.file_name}`, '✓');
    loadExportHistory();
  } else {
    showToast('Export created successfully', '✓');
  }
}

async function loadExportHistory() {
  const records = await fetchApi('/api/export/history');
  const container = document.getElementById('export-history-list');
  container.innerHTML = '';

  if (!records || records.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding: 20px; color: var(--text-secondary); font-size: 13px;">No exported reports yet. Click above to generate one.</div>`;
    return;
  }

  records.forEach(rec => {
    const row = document.createElement('div');
    row.className = 'history-item-row';
    row.innerHTML = `
      <div class="history-meta">
        <span class="history-filename">${rec.file_name}</span>
        <span class="history-details">${rec.created_at} • ${formatBytes(rec.size_bytes)} • ${rec.record_count} apps</span>
      </div>
      <div class="history-actions">
        <button class="icon-btn delete-btn" title="Delete record">🗑️</button>
      </div>
    `;

    row.querySelector('.delete-btn').addEventListener('click', async () => {
      await fetchApi(`/api/export/delete?id=${rec.id}`, { method: 'POST' });
      loadExportHistory();
      showToast('Record deleted');
    });

    container.appendChild(row);
  });
}

// Event Listeners
function setupEvents() {
  // Refresh Button
  document.getElementById('btn-refresh').addEventListener('click', async () => {
    await pollTelemetry();
    showToast('Telemetry refreshed', '↻');
  });

  // Time Filter Buttons
  document.querySelectorAll('#filter-pill-group .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#filter-pill-group .pill-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      AppState.currentFilter = btn.dataset.filter;
      if (AppState.currentTab === 'apps') loadAllApps();
      showToast(`Filtered by ${btn.textContent}`);
    });
  });

  // Search input
  document.getElementById('app-search-input').addEventListener('input', (e) => {
    AppState.searchQuery = e.target.value;
    filterAndRenderFullAppList();
  });

  // Sort selector
  document.getElementById('sort-select').addEventListener('change', (e) => {
    AppState.currentSort = e.target.value;
    filterAndRenderFullAppList();
  });

  // Modal Close
  document.getElementById('modal-close').addEventListener('click', () => {
    document.getElementById('app-detail-modal').classList.remove('open');
  });
  document.getElementById('app-detail-modal').addEventListener('click', (e) => {
    if (e.target.id === 'app-detail-modal') {
      document.getElementById('app-detail-modal').classList.remove('open');
    }
  });

  // Export Buttons
  document.getElementById('btn-export-xlsx').addEventListener('click', () => handleExport('xlsx'));
  document.getElementById('btn-export-csv').addEventListener('click', () => handleExport('csv'));

  // Theme Switcher
  document.querySelectorAll('#theme-selector .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#theme-selector .pill-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const theme = btn.dataset.theme;
      document.body.className = `theme-${theme}`;
      localStorage.setItem('nettrack_theme', theme);
      showToast(`Applied ${theme === 'dark' ? 'Dark Obsidian' : 'Slate Porcelain'} Glass`);
    });
  });

  // Restore saved theme
  const savedTheme = localStorage.getItem('nettrack_theme');
  if (savedTheme) {
    document.body.className = `theme-${savedTheme}`;
    document.querySelectorAll('#theme-selector .pill-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.theme === savedTheme);
    });
  }

  // Polling Interval
  document.getElementById('polling-select').addEventListener('change', async (e) => {
    const val = parseInt(e.target.value);
    await fetchApi('/api/settings/update', {
      method: 'POST',
      body: JSON.stringify({ polling_interval_secs: val })
    });
    showToast(`Polling interval updated to ${val}s`);
  });
}

// Fallback Mock for Headless / Static preview
function getFallbackData(endpoint) {
  if (endpoint === '/api/dashboard') {
    return {
      speed: { current_rx_bps: 1250000, current_tx_bps: 420000, peak_rx_bps: 4500000, peak_tx_bps: 1800000 },
      daily_summary: {
        total_rx_bytes: 405190000,
        total_tx_bytes: 90650000,
        total_combined_bytes: 495840000,
        peak_hour: 15,
        hourly_distribution: [12, 5, 2, 0, 0, 4, 18, 45, 80, 110, 95, 140, 120, 160, 210, 350, 180, 130, 90, 85, 110, 70, 40, 20].map(v => v * 1024 * 1024)
      },
      interfaces: [
        { name: 'wlan0', display_name: 'MediaTek Wi-Fi 6E MT7922', interface_type: 'wifi', mac_address: '30:03:C8:E3:00:DF', rx_bytes: 405190000, tx_bytes: 90650000, total_bytes: 495840000, is_up: true }
      ],
      active_interface: 'MediaTek Wi-Fi 6E MT7922',
      top_apps: [
        { package_name: 'chrome.exe', app_name: 'Google Chrome', rx_bytes: 240000000, tx_bytes: 35000000, total_bytes: 275000000, connection_count: 14 },
        { package_name: 'discord.exe', app_name: 'Discord', rx_bytes: 85000000, tx_bytes: 18000000, total_bytes: 103000000, connection_count: 8 },
        { package_name: 'spotify.exe', app_name: 'Spotify Music', rx_bytes: 65000000, tx_bytes: 4000000, total_bytes: 69000000, connection_count: 4 },
        { package_name: 'code.exe', app_name: 'Visual Studio Code', rx_bytes: 28000000, tx_bytes: 6000000, total_bytes: 34000000, connection_count: 5 }
      ]
    };
  }
  if (endpoint.startsWith('/api/apps')) {
    return [
      { package_name: 'chrome.exe', app_name: 'Google Chrome', rx_bytes: 240000000, tx_bytes: 35000000, total_bytes: 275000000, connection_count: 14 },
      { package_name: 'discord.exe', app_name: 'Discord', rx_bytes: 85000000, tx_bytes: 18000000, total_bytes: 103000000, connection_count: 8 },
      { package_name: 'spotify.exe', app_name: 'Spotify Music', rx_bytes: 65000000, tx_bytes: 4000000, total_bytes: 69000000, connection_count: 4 },
      { package_name: 'code.exe', app_name: 'Visual Studio Code', rx_bytes: 28000000, tx_bytes: 6000000, total_bytes: 34000000, connection_count: 5 }
    ];
  }
  if (endpoint.startsWith('/api/app/trend')) {
    return [15, 24, 40, 18, 55, 62, 85].map(v => v * 1024 * 1024);
  }
  return [];
}

// Initialization
document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  setupEvents();
  pollTelemetry();
  AppState.pollTimer = setInterval(pollTelemetry, 1000);
});
