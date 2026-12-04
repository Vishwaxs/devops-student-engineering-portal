# CIA-3: End-to-End DevOps Mini Project — Student Engineering Portal

**University:** Christ (Deemed to be University) — Department of Computer Science  
**Course:** 2026-5 MCA B-DevOps | **Assessment:** CIA-3 (Submission Component)  
**Student:** Vishwas Vashishtha (Reg. No. `2547255`)  
**Requirement:** *"Implement an end-to-end DevOps mini project integrating CI/CD, Kubernetes and monitoring."*

---

## Architecture Overview

1. **Application & Docker (`app/`, `docker/`):** Instrumented Express Student Portal (`prom-client` `/metrics`, `/healthz`, `/ready`, `/version`, `/api/info`, `/config`, `/secret-status`, `/work`, `/simulate-error`, graceful `SIGTERM` drain, security headers, built-in `node:test` suite) packaged via a multi-stage `node:20-alpine` Dockerfile running as non-root `USER node` (UID `1000`).
2. **CI/CD Automation (`.github/workflows/cia3-cicd.yml`):**
   - **CI (`ubuntu-latest`):** Node `22`, `npm ci`, syntax checks, `npm audit`, build metadata (`dist/build-info.json`), unit tests (`node --test`), `helm lint --strict`, YAML/JSON validation.
   - **Package (`ubuntu-latest`):** Multi-stage Docker build pushed to GitHub Container Registry (`ghcr.io/vishwaxs/cia3-student-portal`).
   - **CD (`[self-hosted, Windows]`):** Pulls exact commit tag from GHCR, loads image into Kind Kubernetes (`docker-desktop`), deploys Prometheus/Alertmanager/Grafana monitoring (`kubectl apply -k monitoring/`), deploys/upgrades the Helm chart (`helm upgrade --install cia3-portal`), runs the post-upgrade smoke verification Job, and verifies live HTTP/metrics/observability endpoints.
3. **Kubernetes & Helm (`helm/cia3-portal/`, `kubernetes/`):** Namespace `cia3-devops`, ConfigMap + external Secret (`cia3-app-secrets`), `RollingUpdate` (`maxSurge: 1, maxUnavailable: 0`), `checksum/config` sha256 annotation, readiness/liveness probes, `preStop` connection drain, resource requests/limits, verification `Job` (`cia3-portal-smoke-job`), and scheduled audit `CronJob` (`cia3-health-audit`).
4. **Monitoring & Alerting (`monitoring/`):** Kubernetes-native Prometheus (`v2.54.1` with Pod service discovery RBAC + service scrape), Alertmanager (`v0.27.0`), Webhook Receiver (`:9099`), and auto-provisioned 10-panel Grafana (`11.3.0`) dashboard (`cia3-app-obs`).

---

## Quick Start (Local Reproduction)

```powershell
cd cia3-end-to-end-project

# 1. Run local tests & Helm lint
npm --prefix app ci
npm --prefix app run lint
npm --prefix app run build
npm --prefix app test
helm lint .\helm\cia3-portal --strict

# 2. Deploy application (Helm) + monitoring (Kustomize) to Kubernetes namespace cia3-devops
.\scripts\deploy_k8s_and_monitoring.ps1

# 3. Verify Kubernetes resources, HTTP routes, Prometheus, Alertmanager & Grafana
.\scripts\verify_end_to_end.ps1

# 4. Open all 5 browser links persistently on Windows (`8180`, `9190`, `9193`, `9199`, `3130`)
.\scripts\start_tunnels.ps1

# 5. Run live fault injection (HighErrorRate + ApplicationDown outage) & recovery test
.\scripts\outage_and_recovery_test.ps1
```

## Documentation & Submission Files

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System design, provenance attribution & port map
- [evidence/SCREENSHOT_REGISTER.md](evidence/SCREENSHOT_REGISTER.md) — Verified Windows & browser screenshot index (added after execution verification)
- Additional reports (`CIA3_End_to_End_DevOps_Project_Vishwas_Vashishtha_2547255.{pdf,docx}`, `VIVA_PREPARATION.md`, `LIVE_DEMONSTRATION_GUIDE.md`, `QUICK_COMMAND_REFERENCE.md`, `EXECUTION_VERIFICATION_REPORT.md`)

