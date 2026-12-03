import express from 'express';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { applySecurityHeaders, attachGracefulShutdown, escapeHtml } from './src/utils.js';

const __filename = fileURLToPath(import.meta.url);
const MAX_HISTORY = 50;

/**
 * Builds the Alertmanager webhook receiver Express app with bounded in-memory delivery history.
 */
export function createWebhookApp() {
  const app = express();
  const receivedAlerts = [];

  applySecurityHeaders(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/healthz', (req, res) => {
    res.status(200).json({
      status: 'UP',
      service: 'cia3-webhook-receiver',
      totalReceived: receivedAlerts.length,
    });
  });

  app.get('/api/alerts', (req, res) => {
    res.status(200).json({
      totalReceived: receivedAlerts.length,
      deliveries: receivedAlerts,
    });
  });

  app.post('/alerts', (req, res) => {
    const payload = req.body && typeof req.body === 'object' ? req.body : {};
    const entry = {
      receivedAt: new Date().toISOString(),
      status: String(payload.status || 'unknown'),
      receiver: String(payload.receiver || 'cia3-webhook'),
      groupLabels: payload.groupLabels || {},
      commonLabels: payload.commonLabels || {},
      alerts: Array.isArray(payload.alerts)
        ? payload.alerts.map((alert) => ({
            status: alert?.status,
            labels: alert?.labels,
            annotations: alert?.annotations,
            startsAt: alert?.startsAt,
            endsAt: alert?.endsAt,
          }))
        : [],
    };

    receivedAlerts.unshift(entry);
    if (receivedAlerts.length > MAX_HISTORY) {
      receivedAlerts.pop();
    }

    const alertName = entry.commonLabels?.alertname || entry.groupLabels?.alertname || 'n/a';
    console.log(
      `[cia3-webhook] ${entry.receivedAt} status=${entry.status} alert=${alertName} count=${entry.alerts.length}`
    );

    res.status(200).json({ ok: true, receivedAt: entry.receivedAt });
  });

  app.get('/', (req, res) => {
    const rows = receivedAlerts
      .map((delivery) => {
        const alertName = delivery.commonLabels?.alertname || delivery.groupLabels?.alertname || 'unknown';
        const severity = delivery.commonLabels?.severity || 'n/a';
        const badgeClass = delivery.status === 'firing' ? 'badge-fire' : 'badge-res';
        const summary = delivery.alerts[0]?.annotations?.summary || delivery.alerts[0]?.annotations?.description || '';
        return `<tr>
          <td>${escapeHtml(delivery.receivedAt)}</td>
          <td><span class="badge ${badgeClass}">${escapeHtml(delivery.status.toUpperCase())}</span></td>
          <td><strong>${escapeHtml(alertName)}</strong></td>
          <td>${escapeHtml(severity)}</td>
          <td>${escapeHtml(delivery.alerts.length)}</td>
          <td>${escapeHtml(summary)}</td>
        </tr>`;
      })
      .join('');

    res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CIA-3 Alertmanager Webhook Receiver</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0f172a; color: #f8fafc; padding: 24px; }
    .wrap { max-width: 1080px; margin: 0 auto; }
    h1 { margin-bottom: 6px; font-size: 22px; }
    p { color: #94a3b8; margin-bottom: 18px; }
    code { background: #1e293b; padding: 2px 6px; border-radius: 4px; color: #38bdf8; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 10px; overflow: hidden; border: 1px solid #334155; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #334155; font-size: 13px; }
    th { background: #1e3a8a; color: #fff; text-transform: uppercase; font-size: 11px; letter-spacing: 0.04em; }
    .badge { padding: 3px 9px; border-radius: 999px; font-weight: 700; font-size: 11px; }
    .badge-fire { background: #dc2626; color: #fff; }
    .badge-res { background: #059669; color: #fff; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>CIA-3 Alertmanager Webhook Receiver</h1>
    <p>Total Deliveries Received: <strong>${receivedAlerts.length}</strong> | Endpoints: <code>POST /alerts</code> · <code>GET /api/alerts</code> · <code>GET /healthz</code></p>
    <table>
      <thead>
        <tr><th>Received At (UTC)</th><th>Status</th><th>Alert</th><th>Severity</th><th>Count</th><th>Summary</th></tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="6">No Alertmanager webhook notifications received yet.</td></tr>'}
      </tbody>
    </table>
  </div>
</body>
</html>`);
  });

  return { app, receivedAlerts };
}

const isMain = Boolean(process.argv[1]) && resolve(process.argv[1]) === __filename;
if (isMain) {
  const port = Number(process.env.WEBHOOK_PORT || 9099);
  const { app } = createWebhookApp();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[cia3-webhook] Listening on 0.0.0.0:${port}`);
  });

  attachGracefulShutdown(server, { serviceName: 'cia3-webhook' });
}
