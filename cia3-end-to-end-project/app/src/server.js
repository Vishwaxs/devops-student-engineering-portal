import express from 'express';
import os from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import client from 'prom-client';
import {
  applySecurityHeaders,
  attachGracefulShutdown,
  parseDelayMs,
  pickNonEmpty,
  readJsonSafe,
} from './utils.js';
import { renderPortalDashboard } from './views.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const APP_ROOT = resolve(__dirname, '..');

const KNOWN_ROUTES = new Set([
  '/',
  '/healthz',
  '/ready',
  '/version',
  '/api/info',
  '/config',
  '/secret-status',
  '/work',
  '/simulate-error',
  '/metrics',
]);

/**
 * Maps unknown request paths to /other so Prometheus label cardinality stays bounded.
 */
export function normalizeRoute(pathname) {
  return KNOWN_ROUTES.has(pathname) ? pathname : '/other';
}

function getSecretStatus(env) {
  const hasAdminUser = typeof env.APP_ADMIN_USER === 'string' && env.APP_ADMIN_USER.trim().length > 0;
  const hasApiToken = typeof env.APP_API_TOKEN === 'string' && env.APP_API_TOKEN.trim().length > 0;
  return {
    secretConfigured: hasAdminUser && hasApiToken,
    keys: {
      APP_ADMIN_USER: hasAdminUser,
      APP_API_TOKEN: hasApiToken,
    },
  };
}

function resolveRuntimeConfig(overrides) {
  const env = overrides.env ?? process.env;
  const pkg = readJsonSafe(join(APP_ROOT, 'package.json'));
  const buildInfo = overrides.buildInfo ?? readJsonSafe(overrides.buildInfoPath ?? join(APP_ROOT, 'dist', 'build-info.json'));
  const hostname = os.hostname();

  return {
    env,
    hostname,
    version: pickNonEmpty(overrides.appVersion, env.APP_VERSION, buildInfo.version, pkg.version, '1.0.0'),
    buildNumber: pickNonEmpty(overrides.buildNumber, env.BUILD_NUMBER, buildInfo.buildNumber, 'local'),
    gitCommit: pickNonEmpty(overrides.gitCommit, env.GIT_COMMIT, buildInfo.gitCommit, 'local'),
    deploySource: pickNonEmpty(overrides.deploySource, env.DEPLOY_SOURCE, buildInfo.deploySource, 'Local'),
    builtAt: pickNonEmpty(overrides.builtAt, buildInfo.builtAt, 'local-dev'),
    environment: pickNonEmpty(overrides.environment, env.ENVIRONMENT, 'development'),
    appName: pickNonEmpty(overrides.appName, env.APP_NAME, 'CIA-3 Student Engineering Portal'),
    course: pickNonEmpty(overrides.course, env.APP_COURSE, '2026-5 MCA B-DevOps'),
    message: pickNonEmpty(overrides.message, env.APP_MESSAGE, 'CI/CD, Kubernetes & Observability Pipeline Active'),
    logLevel: pickNonEmpty(overrides.logLevel, env.LOG_LEVEL, 'info'),
    podName: pickNonEmpty(overrides.podName, env.POD_NAME, env.HOSTNAME, hostname),
    podNamespace: pickNonEmpty(overrides.podNamespace, env.POD_NAMESPACE, 'local'),
    podIp: pickNonEmpty(overrides.podIp, env.POD_IP, '127.0.0.1'),
    nodeName: pickNonEmpty(overrides.nodeName, env.NODE_NAME, env.HOSTNAME, hostname),
  };
}

function createMetricsRegistry(podName) {
  const register = new client.Registry();

  client.collectDefaultMetrics({
    register,
    labels: { service: 'cia3-portal', pod: podName },
  });

  const httpRequestsTotal = new client.Counter({
    name: 'app_http_requests_total',
    help: 'Total HTTP requests served by the CIA-3 Student Portal',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register],
  });

  const httpErrorsTotal = new client.Counter({
    name: 'app_http_errors_total',
    help: 'Total HTTP 5xx error responses returned by the CIA-3 Student Portal',
    labelNames: ['method', 'route', 'status_code'],
    registers: [register],
  });

  const httpRequestDuration = new client.Histogram({
    name: 'app_http_request_duration_seconds',
    help: 'HTTP request duration histogram in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5],
    registers: [register],
  });

  // Pre-initialize error counter so Prometheus rules see a 0 baseline before any 5xx occurs
  httpErrorsTotal.inc({ method: 'GET', route: '/simulate-error', status_code: '500' }, 0);

  return { register, httpRequestsTotal, httpErrorsTotal, httpRequestDuration };
}

/**
 * Builds the instrumented Express application, Prometheus registry, and lifecycle state.
 */
export function createApp(overrides = {}) {
  const app = express();
  const config = resolveRuntimeConfig(overrides);
  const { register, httpRequestsTotal, httpErrorsTotal, httpRequestDuration } = createMetricsRegistry(config.podName);

  const state = {
    isReady: overrides.isReady !== undefined ? Boolean(overrides.isReady) : true,
    shuttingDown: false,
    startedAt: Date.now(),
    totalRequests: 0,
    totalErrors: 0,
  };

  applySecurityHeaders(app);

  app.use((req, res, next) => {
    const startNs = process.hrtime.bigint();
    const route = normalizeRoute(req.path);
    res.on('finish', () => {
      const elapsedSec = Number(process.hrtime.bigint() - startNs) / 1e9;
      const status = String(res.statusCode);
      const labels = { method: req.method, route, status_code: status };
      httpRequestsTotal.inc(labels);
      httpRequestDuration.observe(labels, elapsedSec);
      state.totalRequests += 1;
      if (res.statusCode >= 500) {
        httpErrorsTotal.inc(labels);
        state.totalErrors += 1;
      }
    });
    next();
  });

  app.use(express.static(join(__dirname, 'public')));

  app.get('/healthz', (req, res) => {
    res.status(200).json({
      status: 'UP',
      service: 'cia3-student-portal',
      version: config.version,
      uptimeSeconds: Math.floor((Date.now() - state.startedAt) / 1000),
    });
  });

  app.get('/ready', (req, res) => {
    if (!state.isReady || state.shuttingDown) {
      return res.status(503).json({
        status: 'DRAINING',
        podName: config.podName,
        version: config.version,
      });
    }
    return res.status(200).json({
      status: 'READY',
      podName: config.podName,
      version: config.version,
    });
  });

  app.get('/version', (req, res) => {
    res.status(200).json({
      app: config.appName,
      version: config.version,
      buildNumber: config.buildNumber,
      gitCommit: config.gitCommit,
      deploySource: config.deploySource,
      builtAt: config.builtAt,
      podName: config.podName,
      hostname: config.hostname,
    });
  });

  app.get('/api/info', (req, res) => {
    res.status(200).json({
      app: config.appName,
      version: config.version,
      environment: config.environment,
      podName: config.podName,
      podNamespace: config.podNamespace,
      podIp: config.podIp,
      nodeName: config.nodeName,
      nodeVersion: process.version,
      uptimeSeconds: Math.floor((Date.now() - state.startedAt) / 1000),
      totalRequests: state.totalRequests,
      totalErrors: state.totalErrors,
      memoryRssMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
      deploySource: config.deploySource,
    });
  });

  app.get('/config', (req, res) => {
    res.status(200).json({
      appName: config.appName,
      environment: config.environment,
      course: config.course,
      message: config.message,
      logLevel: config.logLevel,
    });
  });

  app.get('/secret-status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(getSecretStatus(config.env));
  });

  app.get('/work', async (req, res) => {
    const delayMs = parseDelayMs(req.query.delayMs, { defaultMs: 45, minMs: 0, maxMs: 1500 });
    await new Promise((done) => setTimeout(done, delayMs));
    res.status(200).json({
      status: 'OK',
      workCompleted: true,
      delayMs,
    });
  });

  app.get('/simulate-error', (req, res) => {
    res.status(500).json({
      status: 'ERROR',
      simulated: true,
      message: 'Controlled HTTP 500 error triggered for Alertmanager HighErrorRate verification',
    });
  });

  app.get('/metrics', async (req, res) => {
    try {
      res.set('Content-Type', register.contentType);
      res.end(await register.metrics());
    } catch (err) {
      res.status(500).json({ status: 'ERROR', message: err.message });
    }
  });

  app.get('/', (req, res) => {
    const html = renderPortalDashboard({
      config,
      state,
      secretStatus: getSecretStatus(config.env),
      hostname: config.hostname,
      memoryRssMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
    });
    res.status(200).type('html').send(html);
  });

  return { app, register, state };
}

const isMain = Boolean(process.argv[1]) && resolve(process.argv[1]) === __filename;
if (isMain) {
  const port = Number(process.env.PORT || 8080);
  const { app, state } = createApp();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(
      `[cia3-portal] Listening on 0.0.0.0:${port} | env=${process.env.ENVIRONMENT || 'development'} | version=${process.env.APP_VERSION || '1.0.0'}`
    );
  });

  attachGracefulShutdown(server, {
    serviceName: 'cia3-portal',
    onShutdown: () => {
      state.shuttingDown = true;
      state.isReady = false;
    },
  });
}
