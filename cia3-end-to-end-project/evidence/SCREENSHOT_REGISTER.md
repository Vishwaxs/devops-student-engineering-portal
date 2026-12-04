# Evidence & Screenshot Register — CIA-3 End-to-End DevOps Mini Project

All 29 screenshots below are genuine captures taken from the Windows 11 laptop (`Chrome` browser sessions, GitHub public web UI, and interactive Windows PowerShell terminals). Zero synthetic images, AI-generated mocks, or fabricated outputs exist.

| ID | Filename | Component | What it proves | Source | Verified |
|---|---|---|---|---|---|
| C-01 | `evidence/ci-cd/01_github_repo_branch.png` | GitHub Repo | Branch `feature/cia3-end-to-end-devops` pushed (`38dcaa0`) alongside prior lab folders intact | Windows 11 Chrome (`github.com`) | Yes |
| C-02 | `evidence/ci-cd/02_github_workflow_yaml.png` | GitHub Workflow | Workflow `.github/workflows/cia3-cicd.yml` hosted on GitHub | Windows 11 Chrome (`github.com`) | Yes |
| C-03 | `evidence/ci-cd/03_github_actions_run_summary.png` | GitHub Actions Run #1 | Run `47144823715` completing all 3 stages (`CI`, `GHCR Push`, `Self-Hosted K8s Deploy`) in `1m 56s` | Windows 11 Chrome (`github.com`) | Yes |
| C-04 | `evidence/ci-cd/04_github_actions_deploy_job.png` | Deploy Job Log | Self-hosted runner (`vishwas-win11-lab7`) completing GHCR pull, Kind load, Helm deploy, and endpoint verify | Windows 11 Chrome (`github.com`) | Yes |
| C-05 | `evidence/ci-cd/05_github_packages_ghcr.png` | GitHub Packages | Published GHCR container package `cia3-student-portal` under `Vishwaxs` | Windows 11 Chrome (`github.com`) | Yes |
| D-01 | `evidence/docker/01_git_docker_helm_terminal.png` | Git, Docker & Helm CLI | `git log` (`38dcaa0`), `docker images` (`sha-38dcaa0`, `v1.1.0`, `latest`, `205MB`), and `helm history` (Revs `1–3`) | User Windows PowerShell | Yes |
| K-01 | `evidence/kubernetes/01_kubectl_resources_and_verify.png` | Kubernetes CLI (`cia3-devops`) | Live Pods, NodePort Services, Deployments, ReplicaSets, `cia3-portal-smoke-job` `Complete`, `cia3-health-audit` CronJob, ConfigMaps & Secrets | User Windows PowerShell | Yes |
| B-01 | `evidence/browser/01_portal_v1_healthy.png` | Portal UI (`v1.0.0`) | Live Kubernetes Pod serving `v1.0.0` (blue), commit `38dcaa0`, Pod IP, probes `UP`/`READY`, redacted Secret flags | Windows 11 Chrome (`127.0.0.1:8180`) | Yes |
| B-02 | `evidence/browser/02_portal_metrics_endpoint.png` | Portal `/metrics` | Raw `prom-client` metrics text (`service="cia3-portal"`, `pod="..."`, RSS memory, CPU seconds) | Windows 11 Chrome (`127.0.0.1:8180/metrics`) | Yes |
| B-03 | `evidence/browser/03_portal_version_json.png` | Portal `/version` | JSON release payload (`version: 1.0.0`, `buildNumber: 1`, `gitCommit: 38dcaa0`, `deploySource: GitHub Actions -> Helm/K8s`) | Windows 11 Chrome (`127.0.0.1:8180/version`) | Yes |
| B-04 | `evidence/browser/04_portal_v1_1_rolling_update.png` | Rolling Update (`v1.1.0`) | Zero-downtime Helm upgrade to emerald `v1.1.0` (`#2`) with updated `ConfigMap` message (`checksum/config`) | Windows 11 Chrome (`127.0.0.1:8180`) | Yes |
| B-05 | `evidence/browser/05_portal_rollback_v1_0.png` | Helm Rollback (`Rev 3 -> 1`) | Rollback restoring blue `v1.0.0` (`#1`, `38dcaa0`) | Windows 11 Chrome (`127.0.0.1:8180`) | Yes |
| B-06 | `evidence/browser/06_portal_secret_status_json.png` | Portal `/secret-status` | Secret metadata endpoint verifying both keys `true` with values redacted | Windows 11 Chrome (`127.0.0.1:8180/secret-status`) | Yes |
| M-01 | `evidence/monitoring/01_prometheus_targets_up.png` | Prometheus Targets | Pod SD discovering `2/2` Pod targets + `cia3-portal-service` + self `UP` | Windows 11 Chrome (`127.0.0.1:9190/targets`) | Yes |
| M-02 | `evidence/monitoring/02_prometheus_rules_loaded.png` | Prometheus Rules | Group `cia3-portal-alerts` with 4 rules (`ApplicationDown`, `ReplicasDegraded`, `HighErrorRate`, `HighMemoryUsage`) | Windows 11 Chrome (`127.0.0.1:9190/rules`) | Yes |
| M-03 | `evidence/monitoring/03_prometheus_query_requests.png` | PromQL Query | Live `sum by (route) (app_http_requests_total)` table across normalized routes | Windows 11 Chrome (`127.0.0.1:9190/graph`) | Yes |
| M-04 | `evidence/monitoring/04_grafana_datasource_verified.png` | Grafana Datasource | `Prometheus` datasource (`http://cia3-prometheus-svc:9090`) returning `Successfully queried the Prometheus API.` | Windows 11 Chrome (`127.0.0.1:3130`) | Yes |
| M-05 | `evidence/monitoring/05_grafana_dashboard_healthy.png` | Grafana Baseline | 10-panel dashboard showing `UP`, `2` Ready Pods, `0` Alerts, `347` requests, per-Pod CPU/memory | Windows 11 Chrome (`127.0.0.1:3130`) | Yes |
| M-06 | `evidence/monitoring/06_prometheus_scaled_3_pods.png` | Scaling Discovery (`3/3`) | Prometheus Pod SD automatically scraping all `3/3` scaled Pod IPs (`10.244.0.12`, `.13`, `.20`) | Windows 11 Chrome (`127.0.0.1:9190/targets`) | Yes |
| M-07 | `evidence/monitoring/07_prometheus_high_error_firing.png` | `HighErrorRate` Alert | Prometheus `/alerts` showing `HighErrorRate (1 active)` in red during 60x `/simulate-error` burst | Windows 11 Chrome (`127.0.0.1:9190/alerts`) | Yes |
| M-08 | `evidence/monitoring/08_prometheus_outage_down.png` | Target `DOWN` Outage | Prometheus `/targets` showing `cia3-portal-service (0/1 up)` `DOWN` (`connection refused`) at `0` replicas | Windows 11 Chrome (`127.0.0.1:9190/targets`) | Yes |
| M-09 | `evidence/monitoring/09_prometheus_alerts_firing.png` | Prometheus Outage Alerts | `ApplicationDown (2 active)`, `ReplicasDegraded (1 active)`, and `HighErrorRate (1 active)` firing | Windows 11 Chrome (`127.0.0.1:9190/alerts`) | Yes |
| M-10 | `evidence/monitoring/10_alertmanager_firing.png` | Alertmanager Firing | Alertmanager `:9093` grouping active `ApplicationDown`, `HighErrorRate`, and `ReplicasDegraded` alerts | Windows 11 Chrome (`127.0.0.1:9193`) | Yes |
| M-11 | `evidence/monitoring/11_webhook_firing.png` | Webhook Firing UI | Webhook Receiver `:9099` logging 3 `FIRING` deliveries | Windows 11 Chrome (`127.0.0.1:9199`) | Yes |
| M-12 | `evidence/monitoring/12_grafana_dashboard_outage.png` | Grafana Outage View | Dashboard showing red `DOWN`, `0` Ready App Pods, `3` Active Alerts, and `~50%` 5xx error spike | Windows 11 Chrome (`127.0.0.1:3130`) | Yes |
| M-13 | `evidence/monitoring/13_prometheus_alerts_resolved.png` | Prometheus Resolved | All 4 alert rules back to `Inactive (4)` / `Firing (0)` after scale-back to `2` replicas | Windows 11 Chrome (`127.0.0.1:9190/alerts`) | Yes |
| M-14 | `evidence/monitoring/14_alertmanager_resolved.png` | Alertmanager Resolved | Alertmanager cleared (`No alert groups found`) | Windows 11 Chrome (`127.0.0.1:9193`) | Yes |
| M-15 | `evidence/monitoring/15_webhook_resolved.png` | Webhook Resolved UI | Webhook Receiver showing `6` total deliveries (`3 FIRING` + `3 RESOLVED`) | Windows 11 Chrome (`127.0.0.1:9199`) | Yes |
| M-16 | `evidence/monitoring/16_grafana_dashboard_recovered.png` | Grafana Recovered View | Dashboard back to green `UP`, `2` Ready App Pods, `0` Active Firing Alerts | Windows 11 Chrome (`127.0.0.1:3130`) | Yes |

