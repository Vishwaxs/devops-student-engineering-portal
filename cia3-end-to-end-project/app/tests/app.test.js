import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, normalizeRoute } from '../src/server.js';
import { parseDelayMs } from '../src/utils.js';
import { createWebhookApp } from '../webhook-receiver.js';

async function startTestServer(expressApp) {
  let server;
  await new Promise((resolve) => {
    server = expressApp.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('normalizeRoute and parseDelayMs handle valid, unknown, and out-of-range inputs', () => {
  assert.equal(normalizeRoute('/'), '/');
  assert.equal(normalizeRoute('/healthz'), '/healthz');
  assert.equal(normalizeRoute('/metrics'), '/metrics');
  assert.equal(normalizeRoute('/unknown/probe/123'), '/other');

  assert.equal(parseDelayMs(undefined), 45);
  assert.equal(parseDelayMs(''), 45);
  assert.equal(parseDelayMs('abc'), 45);
  assert.equal(parseDelayMs('-50'), 0);
  assert.equal(parseDelayMs('0'), 0);
  assert.equal(parseDelayMs('9999'), 1500);
});

test('portal endpoints, security headers, readiness drain, secret redaction, and Prometheus metrics work end-to-end', async () => {
  const sentinelUser = 'SECRET_ADMIN_SENTINEL_999';
  const sentinelToken = 'SECRET_API_TOKEN_SENTINEL_XYZ';

  const { app, state } = createApp({
    env: {
      APP_VERSION: '1.0.0',
      BUILD_NUMBER: '42',
      GIT_COMMIT: 'abc1234',
      DEPLOY_SOURCE: 'GitHub Actions',
      ENVIRONMENT: 'staging',
      APP_NAME: 'CIA-3 Test Portal',
      APP_COURSE: '2026-5 MCA B-DevOps',
      APP_MESSAGE: 'Hello <script>alert("xss")</script>',
      LOG_LEVEL: 'debug',
      POD_NAME: 'cia3-portal-pod-01',
      POD_NAMESPACE: 'cia3-devops',
      POD_IP: '10.244.0.18',
      NODE_NAME: 'docker-desktop',
      APP_ADMIN_USER: sentinelUser,
      APP_API_TOKEN: sentinelToken,
    },
    builtAt: '2026-12-03T12:00:00.000Z',
  });

  const srv = await startTestServer(app);
  try {
    // 1. Verify pre-initialized error metric before /simulate-error is ever called
    const preMetricsRes = await fetch(`${srv.baseUrl}/metrics`);
    assert.equal(preMetricsRes.status, 200);
    assert.match(preMetricsRes.headers.get('content-type') || '', /text\/plain/);
    const preMetricsText = await preMetricsRes.text();
    assert.ok(preMetricsText.includes('app_http_errors_total{method="GET",route="/simulate-error",status_code="500"} 0'));
    assert.ok(preMetricsText.includes('service="cia3-portal"'));
    assert.ok(preMetricsText.includes('pod="cia3-portal-pod-01"'));

    // 2. /healthz and security headers
    const healthRes = await fetch(`${srv.baseUrl}/healthz`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-powered-by'), null);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(healthRes.headers.get('referrer-policy'), 'no-referrer');
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'UP');
    assert.equal(healthJson.service, 'cia3-student-portal');
    assert.equal(healthJson.version, '1.0.0');
    assert.equal(typeof healthJson.uptimeSeconds, 'number');

    // 3. /ready normal and draining (503)
    const readyRes = await fetch(`${srv.baseUrl}/ready`);
    assert.equal(readyRes.status, 200);
    const readyJson = await readyRes.json();
    assert.deepEqual(readyJson, {
      status: 'READY',
      podName: 'cia3-portal-pod-01',
      version: '1.0.0',
    });

    state.isReady = false;
    const drainingRes = await fetch(`${srv.baseUrl}/ready`);
    assert.equal(drainingRes.status, 503);
    const drainingJson = await drainingRes.json();
    assert.equal(drainingJson.status, 'DRAINING');
    state.isReady = true;

    // 4. /version
    const versionRes = await fetch(`${srv.baseUrl}/version`);
    assert.equal(versionRes.status, 200);
    const versionJson = await versionRes.json();
    assert.equal(versionJson.app, 'CIA-3 Test Portal');
    assert.equal(versionJson.version, '1.0.0');
    assert.equal(versionJson.buildNumber, '42');
    assert.equal(versionJson.gitCommit, 'abc1234');
    assert.equal(versionJson.deploySource, 'GitHub Actions');
    assert.equal(versionJson.builtAt, '2026-12-03T12:00:00.000Z');
    assert.equal(versionJson.podName, 'cia3-portal-pod-01');
    assert.ok(versionJson.hostname);

    // 5. /config
    const configRes = await fetch(`${srv.baseUrl}/config`);
    assert.equal(configRes.status, 200);
    const configJson = await configRes.json();
    assert.deepEqual(configJson, {
      appName: 'CIA-3 Test Portal',
      environment: 'staging',
      course: '2026-5 MCA B-DevOps',
      message: 'Hello <script>alert("xss")</script>',
      logLevel: 'debug',
    });

    // 6. /secret-status
    const secretRes = await fetch(`${srv.baseUrl}/secret-status`);
    assert.equal(secretRes.status, 200);
    const secretText = await secretRes.text();
    assert.ok(!secretText.includes(sentinelUser));
    assert.ok(!secretText.includes(sentinelToken));
    const secretJson = JSON.parse(secretText);
    assert.deepEqual(secretJson, {
      secretConfigured: true,
      keys: {
        APP_ADMIN_USER: true,
        APP_API_TOKEN: true,
      },
    });

    // 7. /work clamping
    const workOk = await fetch(`${srv.baseUrl}/work?delayMs=10`);
    assert.equal(workOk.status, 200);
    assert.deepEqual(await workOk.json(), { status: 'OK', workCompleted: true, delayMs: 10 });

    const workMin = await fetch(`${srv.baseUrl}/work?delayMs=-25`);
    assert.equal(workMin.status, 200);
    assert.deepEqual(await workMin.json(), { status: 'OK', workCompleted: true, delayMs: 0 });

    const workDefault = await fetch(`${srv.baseUrl}/work?delayMs=notanumber`);
    assert.equal(workDefault.status, 200);
    assert.deepEqual(await workDefault.json(), { status: 'OK', workCompleted: true, delayMs: 45 });

    // 8. /simulate-error
    const errRes = await fetch(`${srv.baseUrl}/simulate-error`);
    assert.equal(errRes.status, 500);
    const errJson = await errRes.json();
    assert.equal(errJson.status, 'ERROR');
    assert.equal(errJson.simulated, true);
    assert.ok(errJson.message);

    // 9. /api/info
    const infoRes = await fetch(`${srv.baseUrl}/api/info`);
    assert.equal(infoRes.status, 200);
    const infoJson = await infoRes.json();
    assert.equal(infoJson.app, 'CIA-3 Test Portal');
    assert.equal(infoJson.version, '1.0.0');
    assert.equal(infoJson.environment, 'staging');
    assert.equal(infoJson.podName, 'cia3-portal-pod-01');
    assert.equal(infoJson.podNamespace, 'cia3-devops');
    assert.equal(infoJson.podIp, '10.244.0.18');
    assert.equal(infoJson.deploySource, 'GitHub Actions');
    assert.ok(infoJson.totalRequests >= 1);
    assert.equal(infoJson.totalErrors, 2);
    assert.ok(infoJson.memoryRssMB > 0);

    // 10. / HTML output, XSS escaping, and secret non-leakage
    const htmlRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('data-theme="v1.0-blue"'));
    assert.ok(!html.includes('<script>alert("xss")</script>'));
    assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    assert.ok(html.includes('/metrics'));
    assert.ok(html.includes('/secret-status'));
    assert.ok(!html.includes(sentinelUser));
    assert.ok(!html.includes(sentinelToken));

    // 11. Unknown route normalization and post-error metrics
    const unknownRes = await fetch(`${srv.baseUrl}/non-existent-route`);
    assert.equal(unknownRes.status, 404);

    const postMetricsRes = await fetch(`${srv.baseUrl}/metrics`);
    const postMetrics = await postMetricsRes.text();
    assert.ok(postMetrics.includes('app_http_requests_total{method="GET",route="/other",status_code="404"} 1'));
    assert.ok(postMetrics.includes('app_http_errors_total{method="GET",route="/ready",status_code="503"} 1'));
    assert.ok(postMetrics.includes('app_http_errors_total{method="GET",route="/simulate-error",status_code="500"} 1'));
    assert.ok(postMetrics.includes('app_http_request_duration_seconds_bucket'));
    assert.ok(postMetrics.includes('process_resident_memory_bytes'));
    assert.ok(!postMetrics.includes(sentinelUser));
    assert.ok(!postMetrics.includes(sentinelToken));
  } finally {
    await srv.close();
  }
});

test('v1.1+ version enables emerald theme and missing secrets report false booleans', async () => {
  const { app } = createApp({
    env: {
      APP_VERSION: '1.1.0',
    },
  });
  const srv = await startTestServer(app);
  try {
    const secretRes = await fetch(`${srv.baseUrl}/secret-status`);
    assert.equal(secretRes.status, 200);
    assert.deepEqual(await secretRes.json(), {
      secretConfigured: false,
      keys: {
        APP_ADMIN_USER: false,
        APP_API_TOKEN: false,
      },
    });

    const htmlRes = await fetch(`${srv.baseUrl}/`);
    const html = await htmlRes.text();
    assert.ok(html.includes('data-theme="v1.1-emerald"'));
    assert.ok(html.includes('v1.1.0'));
  } finally {
    await srv.close();
  }
});

test('createApp safely falls back when build-info.json is absent and respects buildInfo metadata', async () => {
  const { app } = createApp({
    env: {},
    buildInfoPath: 'C:/nonexistent-path-cia3/dist/build-info.json',
    buildInfo: undefined,
  });
  const srv = await startTestServer(app);
  try {
    const res = await fetch(`${srv.baseUrl}/version`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.version, '1.0.0');
    assert.equal(data.builtAt, 'local-dev');
  } finally {
    await srv.close();
  }

  const { app: builtApp } = createApp({
    env: {},
    buildInfo: {
      version: '1.2.3',
      buildNumber: '88',
      gitCommit: 'deadbeef',
      deploySource: 'DockerBuild',
      builtAt: '2026-12-03T10:00:00.000Z',
    },
  });
  const builtSrv = await startTestServer(builtApp);
  try {
    const res = await fetch(`${builtSrv.baseUrl}/version`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.version, '1.2.3');
    assert.equal(data.buildNumber, '88');
    assert.equal(data.gitCommit, 'deadbeef');
    assert.equal(data.deploySource, 'DockerBuild');
    assert.equal(data.builtAt, '2026-12-03T10:00:00.000Z');
  } finally {
    await builtSrv.close();
  }
});

test('webhook receiver records Alertmanager payloads, exposes JSON/HTML with XSS escaping, and passes healthz', async () => {
  const { app } = createWebhookApp();
  const srv = await startTestServer(app);
  try {
    const healthRes = await fetch(`${srv.baseUrl}/healthz`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(await healthRes.json(), {
      status: 'UP',
      service: 'cia3-webhook-receiver',
      totalReceived: 0,
    });

    const postRes = await fetch(`${srv.baseUrl}/alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'firing',
        receiver: 'cia3-webhook',
        commonLabels: { alertname: 'HighErrorRate<img src=x onerror=alert(1)>', severity: 'warning' },
        alerts: [
          {
            status: 'firing',
            annotations: { summary: '5xx ratio exceeded threshold' },
          },
        ],
      }),
    });
    assert.equal(postRes.status, 200);
    const postJson = await postRes.json();
    assert.equal(postJson.ok, true);

    const apiAlertsRes = await fetch(`${srv.baseUrl}/api/alerts`);
    assert.equal(apiAlertsRes.status, 200);
    const apiAlertsJson = await apiAlertsRes.json();
    assert.equal(apiAlertsJson.totalReceived, 1);

    const htmlRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
    assert.ok(html.includes('HighErrorRate&lt;img src=x onerror=alert(1)&gt;'));
  } finally {
    await srv.close();
  }
});
