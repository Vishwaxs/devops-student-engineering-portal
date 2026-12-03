import { escapeHtml, isElevatedVersion } from './utils.js';

function renderSecretPill(isPresent) {
  return isPresent
    ? '<span class="pill pill-ok">Injected (Redacted)</span>'
    : '<span class="pill pill-warn">Missing</span>';
}

/**
 * Renders the CIA-3 Student Engineering Portal HTML dashboard with strict XSS escaping.
 */
export function renderPortalDashboard({ config, state, secretStatus, hostname, memoryRssMB }) {
  const elevated = isElevatedVersion(config.version);
  const themeVars = elevated
    ? {
        primary: '#059669',
        badge: '#10b981',
        accent: '#34d399',
        glow: 'rgba(16, 185, 129, 0.24)',
        variant: 'v1.1-emerald',
      }
    : {
        primary: '#2563eb',
        badge: '#3b82f6',
        accent: '#38bdf8',
        glow: 'rgba(59, 130, 246, 0.22)',
        variant: 'v1.0-blue',
      };

  const uptimeSeconds = Math.floor((Date.now() - state.startedAt) / 1000);
  const readinessLabel = state.isReady && !state.shuttingDown ? 'READY (200)' : 'DRAINING (503)';
  const readinessClass = state.isReady && !state.shuttingDown ? 'pill-ok' : 'pill-danger';

  return `<!DOCTYPE html>
<html lang="en" data-theme="${themeVars.variant}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(config.appName)} — v${escapeHtml(config.version)}</title>
  <link rel="stylesheet" href="/style.css">
  <style>
    :root {
      --primary: ${themeVars.primary};
      --badge: ${themeVars.badge};
      --accent: ${themeVars.accent};
      --glow: ${themeVars.glow};
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="header">
      <div class="logo-badge">CIA-3</div>
      <div class="title-group">
        <h1>${escapeHtml(config.appName)}</h1>
        <p class="subtitle">${escapeHtml(config.course)} · Automated CI/CD, Kubernetes &amp; Observability</p>
      </div>
      <div class="header-badges">
        <span class="env-pill">ENV: ${escapeHtml(config.environment)}</span>
        <span class="version-tag">v${escapeHtml(config.version)} · #${escapeHtml(config.buildNumber)}</span>
      </div>
    </header>

    <div class="banner">
      <strong>ConfigMap Message:</strong> ${escapeHtml(config.message)}
    </div>

    <main class="grid">
      <section class="card">
        <h2>Release &amp; CI/CD Metadata</h2>
        <div class="pod-banner">Deploy Source: ${escapeHtml(config.deploySource)}</div>
        <div class="row"><span>Application Version</span><strong>v${escapeHtml(config.version)}</strong></div>
        <div class="row"><span>Build Number</span><strong>#${escapeHtml(config.buildNumber)}</strong></div>
        <div class="row"><span>Git Commit</span><strong>${escapeHtml(config.gitCommit)}</strong></div>
        <div class="row"><span>Built At</span><strong>${escapeHtml(config.builtAt)}</strong></div>
      </section>

      <section class="card">
        <h2>Kubernetes Pod &amp; Runtime</h2>
        <div class="pod-banner">Pod: ${escapeHtml(config.podName)}</div>
        <div class="row"><span>Namespace</span><strong>${escapeHtml(config.podNamespace)}</strong></div>
        <div class="row"><span>Pod IP</span><strong>${escapeHtml(config.podIp)}</strong></div>
        <div class="row"><span>Node / Host</span><strong>${escapeHtml(config.nodeName)} (${escapeHtml(hostname)})</strong></div>
        <div class="row"><span>Node Runtime</span><strong>${escapeHtml(process.version)} · ${memoryRssMB} MB RSS</strong></div>
        <div class="row"><span>Uptime</span><strong>${uptimeSeconds}s</strong></div>
      </section>

      <section class="card">
        <h2>ConfigMap &amp; Secret Status</h2>
        <div class="row"><span>Course</span><strong>${escapeHtml(config.course)}</strong></div>
        <div class="row"><span>Log Level</span><strong>${escapeHtml(config.logLevel)}</strong></div>
        <div class="row"><span>Secrets Configured</span><span class="pill ${secretStatus.secretConfigured ? 'pill-ok' : 'pill-warn'}">${secretStatus.secretConfigured ? 'PRESENT' : 'PARTIAL / MISSING'}</span></div>
        <div class="row"><span>APP_ADMIN_USER</span>${renderSecretPill(secretStatus.keys.APP_ADMIN_USER)}</div>
        <div class="row"><span>APP_API_TOKEN</span>${renderSecretPill(secretStatus.keys.APP_API_TOKEN)}</div>
      </section>

      <section class="card">
        <h2>Prometheus Telemetry &amp; Probes</h2>
        <div class="row"><span>Total Requests</span><strong>${state.totalRequests}</strong></div>
        <div class="row"><span>HTTP 5xx Errors</span><strong>${state.totalErrors}</strong></div>
        <div class="row"><span>Liveness Probe (/healthz)</span><span class="pill pill-ok">UP (200)</span></div>
        <div class="row"><span>Readiness Probe (/ready)</span><span class="pill ${readinessClass}">${readinessLabel}</span></div>
        <div class="row"><span>Metrics Registry</span><span class="pill pill-ok">/metrics (prom-client)</span></div>
      </section>

      <section class="card card-wide">
        <h2>End-to-End DevOps Delivery Flow</h2>
        <div class="flow">
          <div class="flow-step">GitHub Push</div>
          <span class="flow-arrow">-&gt;</span>
          <div class="flow-step">${escapeHtml(config.deploySource)}</div>
          <span class="flow-arrow">-&gt;</span>
          <div class="flow-step">Multi-Stage Docker</div>
          <span class="flow-arrow">-&gt;</span>
          <div class="flow-step">Helm &amp; Kubernetes</div>
          <span class="flow-arrow">-&gt;</span>
          <div class="flow-step active">Prometheus + Alertmanager + Grafana</div>
        </div>
      </section>

      <section class="card card-wide">
        <h2>Verification &amp; Observability Endpoints</h2>
        <div class="btn-row">
          <a class="btn" href="/healthz">Health (/healthz)</a>
          <a class="btn" href="/ready">Readiness (/ready)</a>
          <a class="btn" href="/version">Version (/version)</a>
          <a class="btn" href="/api/info">Runtime Info (/api/info)</a>
          <a class="btn" href="/config">ConfigMap (/config)</a>
          <a class="btn" href="/secret-status">Secret Status (/secret-status)</a>
          <a class="btn" href="/work?delayMs=80">Simulate Work (/work)</a>
          <a class="btn btn-warn" href="/simulate-error">Trigger 500 (/simulate-error)</a>
          <a class="btn" href="/metrics">Prometheus (/metrics)</a>
        </div>
      </section>
    </main>

    <footer class="footer">
      ${escapeHtml(config.course)} · Student: Vishwas Vashishtha (2547255) · CIA-3 End-to-End DevOps Mini Project
    </footer>
  </div>
</body>
</html>`;
}
