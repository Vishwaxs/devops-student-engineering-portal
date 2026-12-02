import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/server.js';

let server;
let baseUrl;

test.before(async () => {
  const app = createApp({
    appVersion: '1.0.0-test',
    deploySource: 'AutomatedTest',
    buildNumber: '99',
    gitCommit: 'abc1234',
    environment: 'test',
  });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function fetchJson(path) {
  const res = await fetch(`${baseUrl}${path}`);
  const data = await res.json();
  return { status: res.status, data };
}

test('GET /healthz returns UP status', async () => {
  const { status, data } = await fetchJson('/healthz');
  assert.equal(status, 200);
  assert.equal(data.status, 'UP');
  assert.equal(data.deploySource, 'AutomatedTest');
});

test('GET /ready returns READY status', async () => {
  const { status, data } = await fetchJson('/ready');
  assert.equal(status, 200);
  assert.equal(data.status, 'READY');
  assert.equal(data.buildNumber, '99');
});

test('GET /version returns version and pipeline metadata', async () => {
  const { status, data } = await fetchJson('/version');
  assert.equal(status, 200);
  assert.equal(data.version, '1.0.0-test');
  assert.equal(data.gitCommit, 'abc1234');
});

test('GET /api/info returns runtime metrics and increments counter', async () => {
  const first = await fetchJson('/api/info');
  const second = await fetchJson('/api/info');
  assert.equal(first.status, 200);
  assert.equal(first.data.app, 'MCA DevOps Lab 7 - CI/CD Portal');
  assert.ok(second.data.requestsServed > first.data.requestsServed);
});

test('GET / renders HTML dashboard with deployment source', async () => {
  const res = await fetch(`${baseUrl}/`);
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.ok(html.includes('MCA DevOps Lab Exercise 7'));
  assert.ok(html.includes('Deployed by: AutomatedTest'));
});

