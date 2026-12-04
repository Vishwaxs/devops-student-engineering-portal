# Testing & Failure-Recovery Guide — CIA-3 End-to-End DevOps

## 1. Automated Application & Packaging Tests
Run locally from `cia3-end-to-end-project/`:

```powershell
npm --prefix app ci
npm --prefix app run lint
npm --prefix app audit --omit=dev --audit-level=high
npm --prefix app run build
npm --prefix app test
helm lint .\helm\cia3-portal --strict
kubectl apply --dry-run=client -k .\monitoring
```

`app/tests/app.test.js` executes 5 `node:test` suites covering route normalization, latency clamping, HTTP endpoints (`/healthz`, `/ready`, `/version`, `/api/info`, `/config`, `/secret-status`), security headers, readiness drain (`503`), secret redaction, XSS escaping, theme accent (`v1.0` blue vs `v1.1+` emerald), Prometheus metrics text format, and `webhook-receiver.js`.

---

## 2. Kubernetes Operational Verification
1. **Deployment, Service, ConfigMap, Secret, Jobs & CronJobs:**
   `.\scripts\verify_end_to_end.ps1` verifies Cluster/Nodes, Namespace `cia3-devops`, `2/2` Ready Pods, `cia3-portal-smoke-job` `Complete`, `cia3-health-audit` `Complete`, Service endpoints, Secret redaction (`APP_ADMIN_USER: true`, `APP_API_TOKEN: true`), Prometheus `up` targets, Alertmanager status, Webhook Receiver `/healthz`, and Grafana `10`-panel dashboard.
2. **Horizontal Scaling (`2 -> 3 -> 2`):**
   ```powershell
   kubectl scale deployment/cia3-portal -n cia3-devops --replicas=3
   kubectl rollout status deployment/cia3-portal -n cia3-devops
   ```
   Prometheus `kubernetes_sd_configs` (`cia3-portal-pods`) dynamically discovers the 3rd Pod IP (`3/3 up`) within `5–10s`.
3. **Zero-Downtime Rolling Update & Rollback:**
   ```powershell
   helm upgrade cia3-portal .\helm\cia3-portal -n cia3-devops -f .\helm\cia3-portal\values-v1.1.yaml --wait
   helm rollback cia3-portal 1 -n cia3-devops --wait
   helm history cia3-portal -n cia3-devops
   ```
   Revision `2` rolls out `v1.1.0` (`checksum/config` sha256 update + emerald UI) and triggers `cia3-portal-smoke-job`; Revision `3` rolls cleanly back to Revision `1` (`v1.0.0`, blue UI).
4. **Pod Self-Healing:** Deleting one `cia3-portal` Pod causes the ReplicaSet controller to immediately create and warm a replacement Pod to maintain `2/2` availability.

---

## 3. Controlled Failure & Alert Recovery Suite
Run `.\scripts\outage_and_recovery_test.ps1` to verify:
1. **Baseline (`Test A`):** Normal `/` & `/work` load -> `up=1`, `readyPods=2`.
2. **5xx Error Spike (`Test B1`):** Sustained `GET /simulate-error` requests spike 5xx error ratio above `15%` for `10s`, firing `HighErrorRate` (`warning`) to Alertmanager and Webhook Receiver.
3. **Controlled Outage (`Test B2`):** `kubectl scale deployment/cia3-portal -n cia3-devops --replicas=0` stops app Pods, drops `up{job="cia3-portal-service"}` to `0`, fires `ApplicationDown` (`critical`) and `ReplicasDegraded` (`warning`), delivers `FIRING` webhooks, and updates Grafana to red `DOWN` / `0` Ready App Pods.
4. **Recovery (`Test C`):** Scaling back to `--replicas=2` restores `up=1`, clears active alerts to `0`, triggers `RESOLVED` webhooks (`send_resolved: true`), and returns Grafana panels to green `UP`.

