# Troubleshooting Guide — CIA-3 End-to-End DevOps

| Symptom | Root Cause | Verified Resolution |
|---|---|---|
| `ctr -n k8s.io images import` fails with `archive/tar: invalid tar header` in PowerShell | PowerShell 5.1 converts `\|` stdout pipelines to text encoding, corrupting binary tar streams. | Wrap the pipe in `cmd /c "docker save <image> \| docker exec -i desktop-control-plane ctr -n k8s.io images import -"` (implemented in `.github/workflows/cia3-cicd.yml` and `scripts/deploy_k8s_and_monitoring.ps1`). |
| Pod fails with `CreateContainerConfigError` mentioning `non-numeric user (node)` | `runAsNonRoot: true` requires explicit numeric `runAsUser` when image uses `USER node`. | Set explicit `runAsUser: 1000`, `runAsGroup: 1000` on Portal and Webhook Receiver Pods (and `65534` on BusyBox Job/CronJob/Prometheus/Alertmanager, `472` on Grafana). |
| Pod stays `CreateContainerConfigError` after `helm install` | Required external Secret `cia3-app-secrets` was not created prior to Helm deployment. | Create `cia3-app-secrets` cleanly with `kubectl create secret generic cia3-app-secrets -n cia3-devops --from-literal=...` before `helm upgrade --install`. |
| Windows GitHub Actions runner fails with `helm: not recognized` | Runner background daemon inherited `PATH` from before `helm` was installed via `winget`. | Refresh `$env:PATH` from Machine + User registry keys at the start of CI PowerShell steps. |
| Prometheus UI returns `404 page not found` on `/query` | Prometheus `v2.54.1` classic web UI serves graph/table queries at `/graph`, not `/query`. | Navigate to `http://127.0.0.1:9190/graph?g0.expr=...&g0.tab=1`. |
| Grafana logs `the same UID is used more than once` warnings | Placing an exported dashboard `.json` copy inside the same folder mounted to `/var/lib/grafana/dashboards`. | Keep only `cia3-application-observability.json` in `monitoring/grafana/dashboards/`; save exported snapshots to `evidence/logs/`. |
| Local `port-forward` stops responding after RollingUpdate or Outage scale test | `kubectl port-forward svc/...` binds to one underlying Pod endpoint; replacing/deleting that Pod breaks the tunnel. | Restart `kubectl port-forward -n cia3-devops svc/cia3-portal-svc 8180:80` after rollout or scale recovery. |
| PowerShell 5.1 `@(Invoke-RestMethod .../api/v2/alerts?active=true).Count` returns `1` on `[]` | PowerShell 5.1 converts empty JSON array `[]` to `$null` and `@($null).Count` equals `1`. | Filter via `.Where({ ... })` or `| Where-Object { $_ }` before calling `.Count`. |

