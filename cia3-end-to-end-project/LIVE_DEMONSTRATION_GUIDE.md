# Live Faculty Demonstration Guide — CIA-3 End-to-End DevOps

Use this 5-step sequence when presenting the integrated pipeline in front of faculty or reviewers.

---

## Step 1: Show Git Branch & Real GitHub Actions CI/CD Run
- **Open:** `https://github.com/Vishwaxs/devops-student-engineering-portal/actions/runs/47144823715`
- **What to say:** *"Every push to `feature/cia3-end-to-end-devops` runs Node 22 linting, `npm audit`, unit tests, and Helm chart linting on Ubuntu, pushes a versioned non-root multi-stage image to GHCR, and triggers my connected Windows self-hosted runner to deploy into local Kubernetes via Helm and Kustomize."*
- **Expected result:** 3 green jobs (`ci-build-and-test`, `docker-build-and-push`, `deploy-and-verify`) completing in `1m 56s`.
- **Evidence screenshot:** `evidence/ci-cd/03_github_actions_run_summary.png` & `04_github_actions_deploy_job.png`.

## Step 2: Inspect Kubernetes Resources, Helm & Background Jobs
- **Execute:**
  ```powershell
  kubectl get all,configmap,secret,cronjob,job -n cia3-devops
  helm history cia3-portal -n cia3-devops
  kubectl logs job/cia3-portal-smoke-job -n cia3-devops
  ```
- **What to say:** *"Everything runs isolated inside namespace `cia3-devops`: 2 app Pods deployed by Helm with ConfigMap/Secret injection, `post-upgrade` smoke Job `Complete`, scheduled `cia3-health-audit` CronJob polling `/healthz` and `/api/info`, plus Kubernetes-native Prometheus, Alertmanager, Webhook Receiver, and Grafana."*
- **Expected result:** All Pods `1/1 Running`, Jobs `Complete 1/1`, Secret `cia3-app-secrets` configured.
- **Evidence screenshot:** `evidence/browser/01_portal_v1_healthy.png`.

## Step 3: Demonstrate Scaling or Zero-Downtime Rolling Update + Rollback
- **Execute:**
  ```powershell
  kubectl scale deployment/cia3-portal -n cia3-devops --replicas=3
  # Show Prometheus /targets auto-discovering 3/3 Pods, then return to 2:
  kubectl scale deployment/cia3-portal -n cia3-devops --replicas=2
  ```
- **What to say:** *"Prometheus uses Kubernetes Pod Service Discovery with scoped RBAC to automatically scrape new replicas by Pod IP without static IP edits. Helm revisions also let us perform zero-downtime `v1.1.0` upgrades (`checksum/config` sha256) and instant rollback."*
- **Expected result:** `3/3 up` in Prometheus `/targets`; `helm rollback` restores `v1.0.0`.
- **Evidence screenshot:** `evidence/monitoring/06_prometheus_scaled_3_pods.png`, `evidence/browser/04_portal_v1_1_rolling_update.png`, `05_portal_rollback_v1_0.png`.

## Step 4: Trigger Fault + Controlled Outage & Show Alertmanager + Webhook
- **Execute:** `.\scripts\outage_and_recovery_test.ps1`
- **What to say:** *"We inject 60 HTTP 500 errors via `/simulate-error` to trigger `HighErrorRate`, then scale `cia3-portal` to `0` replicas to trigger `ApplicationDown` and `ReplicasDegraded`. Prometheus evaluates the 5s alert rules, Alertmanager routes grouped JSON payloads, and our containerized webhook receiver logs every delivery."*
- **Expected result:** Prometheus `/alerts` turns red (`Firing`), Alertmanager `:9193` displays active alerts, Webhook Receiver `:9199` shows `FIRING` rows, and Grafana `:3130` flips to red `DOWN` / `0` Ready Pods with a `~50%` error spike.
- **Evidence screenshot:** `evidence/monitoring/07_prometheus_high_error_firing.png` .. `12_grafana_dashboard_outage.png`.

## Step 5: Verify Auto-Recovery & `RESOLVED` Notification
- **What to say:** *"Scaling `cia3-portal` back to `2` replicas brings the service `UP`, clears Alertmanager to 0 active alerts, triggers `RESOLVED` webhook notifications (`send_resolved: true`), and restores green panels in Grafana."*
- **Expected result:** Prometheus `/alerts` `Inactive (4)`, Alertmanager `No alert groups found`, Webhook Receiver showing `RESOLVED` rows, Grafana `UP` & `2` Ready Pods.
- **Evidence screenshot:** `evidence/monitoring/13_prometheus_alerts_resolved.png` .. `16_grafana_dashboard_recovered.png`.

