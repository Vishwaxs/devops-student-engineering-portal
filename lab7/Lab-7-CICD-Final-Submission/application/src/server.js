import express from 'express';
import os from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createApp(overrides = {}) {
  const app = express();
  const appVersion = overrides.appVersion || process.env.APP_VERSION || '1.0.0';
  const deploySource = overrides.deploySource || process.env.DEPLOY_SOURCE || 'Local';
  const buildNumber = overrides.buildNumber || process.env.BUILD_NUMBER || 'dev';
  const gitCommit = overrides.gitCommit || process.env.GIT_COMMIT || 'local';
  const environment = overrides.environment || process.env.ENVIRONMENT || 'development';
  const hostName = process.env.HOSTNAME || os.hostname();
  const startTime = Date.now();
  let requestCount = 0;

  app.use(express.static(join(__dirname, 'public')));
  app.use(express.json());

  app.get('/healthz', (req, res) => {
    res.status(200).json({
      status: 'UP',
      check: 'liveness',
      deploySource,
      buildNumber,
      version: appVersion,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/ready', (req, res) => {
    res.status(200).json({
      status: 'READY',
      check: 'readiness',
      deploySource,
      buildNumber,
      host: hostName,
    });
  });

  app.get('/version', (req, res) => {
    requestCount++;
    res.status(200).json({
      version: appVersion,
      deploySource,
      buildNumber,
      gitCommit,
      environment,
      host: hostName,
      requestsServed: requestCount,
      status: 'ACTIVE',
    });
  });

  app.get('/api/info', (req, res) => {
    requestCount++;
    res.status(200).json({
      app: 'MCA DevOps Lab 7 - CI/CD Portal',
      version: appVersion,
      deploySource,
      buildNumber,
      gitCommit,
      environment,
      host: hostName,
      uptimeSeconds: Math.floor((Date.now() - startTime) / 1000),
      requestsServed: requestCount,
      nodeVersion: process.version,
      memoryUsageMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
    });
  });

  app.get('/', (req, res) => {
    requestCount++;
    const uptime = Math.floor((Date.now() - startTime) / 1000);
    const isGh = deploySource.toLowerCase().includes('github');
    const themeColor = isGh ? '#059669' : '#2563eb';
    const badgeColor = isGh ? '#10b981' : '#3b82f6';
    const accentGlow = isGh ? 'rgba(16, 185, 129, 0.22)' : 'rgba(59, 130, 246, 0.22)';

    res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DevOps Lab 7 - CI/CD Portal (${escapeHtml(deploySource)})</title>
  <link rel="stylesheet" href="/style.css">
  <style>
    :root {
      --primary: ${themeColor};
      --badge: ${badgeColor};
      --glow: ${accentGlow};
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="header">
      <div class="logo-badge">CI/CD</div>
      <div class="title-group">
        <h1>MCA DevOps Lab Exercise 7</h1>
        <p class="subtitle">Automated CI/CD Pipelines with Jenkins &amp; GitHub Actions</p>
      </div>
      <div class="version-tag">v${escapeHtml(appVersion)} &middot; #${escapeHtml(buildNumber)}</div>
    </header>

    <main class="grid">
      <div class="card pod-card">
        <h3>Pipeline Deployment Metadata</h3>
        <div class="pod-id">Deployed by: ${escapeHtml(deploySource)}</div>
        <div class="meta-row"><span>Build Number:</span> <strong>#${escapeHtml(buildNumber)}</strong></div>
        <div class="meta-row"><span>Git Commit:</span> <strong>${escapeHtml(gitCommit)}</strong></div>
        <div class="meta-row"><span>Environment:</span> <strong>${escapeHtml(environment)}</strong></div>
        <div class="meta-row"><span>Container Host:</span> <strong>${escapeHtml(hostName)}</strong></div>
      </div>

      <div class="card metrics-card">
        <h3>Runtime &amp; Health Status</h3>
        <div class="meta-row"><span>Application Version:</span> <strong>v${escapeHtml(appVersion)}</strong></div>
        <div class="meta-row"><span>Requests Served:</span> <strong>${requestCount}</strong></div>
        <div class="meta-row"><span>Container Uptime:</span> <strong>${uptime}s</strong></div>
        <div class="meta-row"><span>Liveness Probe:</span> <span class="badge healthy">/healthz (200 OK)</span></div>
        <div class="meta-row"><span>Readiness Probe:</span> <span class="badge healthy">/ready (Ready)</span></div>
      </div>

      <div class="card architecture-card">
        <h3>CI/CD Delivery Flow</h3>
        <div class="arch-flow">
          <div class="arch-step">Git Commit</div>
          <div class="arch-arrow">-&gt;</div>
          <div class="arch-step">${escapeHtml(deploySource)}</div>
          <div class="arch-arrow">-&gt;</div>
          <div class="arch-step">Docker Build</div>
          <div class="arch-arrow">-&gt;</div>
          <div class="arch-step active">Live Container :8080</div>
        </div>
        <p class="arch-note">Automated build, unit/HTTP test suite, container packaging, deployment, and post-deploy verification.</p>
      </div>

      <div class="card actions-card">
        <h3>Verification Endpoints</h3>
        <div class="button-group">
          <a href="/healthz" class="btn" target="_blank">Health Check (/healthz)</a>
          <a href="/ready" class="btn" target="_blank">Readiness Check (/ready)</a>
          <a href="/version" class="btn" target="_blank">Version &amp; Pipeline Info (/version)</a>
          <a href="/api/info" class="btn" target="_blank">Full Runtime Metadata (/api/info)</a>
        </div>
      </div>
    </main>

    <footer class="footer">
      <p>Course: 2026-5 MCA B-DevOps &middot; Student: Vishwas Vashishtha (2547255) &middot; Lab Exercise 7</p>
    </footer>
  </div>
</body>
</html>`);
  });

  return app;
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  const port = Number(process.env.PORT || 8080);
  const app = createApp();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[Lab7 Portal] Listening on http://0.0.0.0:${port} | source=${process.env.DEPLOY_SOURCE || 'Local'} | build=${process.env.BUILD_NUMBER || 'dev'}`);
  });

  const shutdown = (signal) => {
    console.log(`[${signal}] Closing HTTP server cleanly...`);
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

