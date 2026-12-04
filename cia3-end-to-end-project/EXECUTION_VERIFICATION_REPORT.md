# Execution & Verification Report — CIA-3 End-to-End DevOps Mini Project

**Course:** 2026-5 MCA B-DevOps | **Student:** Vishwas Vashishtha (`2547255`)  
**Branch:** `feature/cia3-end-to-end-devops` | **Commit Tested:** `38dcaa0`

---

## 1. Environment Summary
- **OS & Tooling:** Windows 11, Docker `29.4.0`, Docker Compose `v5.1.1`, Kubernetes `v1.34.11` (`docker-desktop` Kind-mode node `desktop-control-plane`, `containerd://2.3.4`), `kubectl v1.34.1`, `Helm v4.3.2`, Node.js `v22.22.2` (host) / `v20.20.2` (container), Git `2.51.0`.
- **CI/CD Runner & Registry:** GitHub Actions Cloud (`ubuntu-latest`) + self-hosted Windows runner `vishwas-win11-lab7` + GitHub Container Registry (`ghcr.io/vishwaxs/cia3-student-portal`).

---

## 2. Automated Tests, Static Checks & Security Scans
- `npm --prefix app run lint` (`node --check` on 6 JS files): **PASS (`exit 0`)**.
- `npm --prefix app audit --omit=dev --audit-level=high`: **PASS (`found 0 vulnerabilities`)**.
- `npm --prefix app run build`: **PASS** (emits `dist/build-info.json`).
- `npm --prefix app test`: **PASS (`5/5` passed, `0` failed, `0` skipped, `789.49ms`)**.
- `helm lint helm/cia3-portal --strict` (default, `values-v1.1.yaml`, `values-dev.yaml`): **PASS (`0` failed)**.
- `promtool check config`, `promtool check rules` (`4` rules), `amtool check-config` (`1` receiver), `kubectl apply --dry-run=client -k monitoring`: **PASS**.
- Secret & BOM Audit (QA Pass 2 across `58` non-binary files & `33` JSON/YAML files): **`0` leaked secrets**, **`0` UTF-8 BOMs**.

---

## 3. GitHub Actions CI/CD Verification (Run `#1` — ID `47144823715`)
- URL: `https://github.com/Vishwaxs/devops-student-engineering-portal/actions/runs/47144823715`
- Trigger: `push` to `feature/cia3-end-to-end-devops` (`38dcaa0`), Total Duration: `1m 56s`, Status: **`completed / success`**.
  1. `CI - Lint, Audit, Test & Chart Validation (Ubuntu)` -> **`success`** (`15s`).
  2. `Build and Push Container Image (GHCR)` -> **`success`** (`37s`, pushed `ghcr.io/vishwaxs/cia3-student-portal:sha-38dcaa0`, `:v1.0.0`, `:latest`, image size `205MB`, non-root `USER node`).
  3. `Deploy to Kubernetes & Verify Observability (Self-Hosted)` -> **`success`** (`54s`, pulled `:sha-38dcaa0`, loaded Kind `containerd`, applied `monitoring/`, deployed Helm `cia3-portal`, verified `/healthz`, `/ready`, `/version`, `/secret-status`, `/metrics`, Prometheus targets, Alertmanager, Grafana, and ran `docker logout ghcr.io`).

---

## 4. Kubernetes, Helm, Jobs & Operational Verification (`evidence/logs/*.txt`)
- **Resources (`cia3-devops`):** `2/2` `cia3-portal` Pods Running (`0` restarts), `1/1` each for `cia3-prometheus`, `cia3-alertmanager`, `cia3-webhook-receiver`, `cia3-grafana`; `5` NodePort Services (`30180`, `30190`, `30193`, `30199`, `30130`); `cia3-app-secrets` (`Opaque`, `2` keys).
- **Smoke Job & CronJob (`02_jobs_and_grafana_audit.txt`):**
  - `job/cia3-portal-smoke-job` (`helm.sh/hook: post-install,post-upgrade`): `Complete 1/1` (`4s`) confirming `/ready` (`READY`) and `/version` (`38dcaa0`).
  - `cronjob/cia3-health-audit` (`* * * * *`): `Complete 1/1` (`3s–4s`) logging structured JSON `status: PASS` across `/healthz` and `/api/info`.
- **Scaling (`03_scaling_3_replicas.txt`):** Scaled `2 -> 3` replicas; Prometheus Pod SD discovered `3/3` Pods automatically; scaled cleanly back to `2`.
- **Rolling Update, Rollback & Self-Healing (`04_rolling_update_rollback_selfheal.txt`):**
  - `helm upgrade -f values-v1.1.yaml` (Rev `2`, `v1.1.0`, emerald UI, `checksum/config` sha256 rollout).
  - `helm rollback cia3-portal 1` (Rev `3`, restored `v1.0.0` `sha-38dcaa0`, blue UI).
  - Deleted `cia3-portal-65545f9cc6-5m9q7`; ReplicaSet immediately recreated replacement `cia3-portal-65545f9cc6-bcbnz` (`1/1 Running`).

---

## 5. Observability, Alerting & Recovery Verification (`05_fault_outage_recovery.txt`)
- **Prometheus:** Scrapes `2x` `cia3-portal-pods` (RBAC Pod SD), `1x` `cia3-portal-service`, `1x` `prometheus` (`4/4 up`, `5s` interval).
- **Alertmanager & Webhook (`evidence/monitoring/webhook_deliveries.json`):** `6` real deliveries recorded (`3 firing` + `3 resolved`):
  - `HighErrorRate`: triggered by `60` `/simulate-error` HTTP 500 hits (`firing` `16:09:08.427Z`, auto-`resolved` `16:10:08.122Z`).
  - `ApplicationDown` & `ReplicasDegraded`: triggered by scaling `cia3-portal` to `0` (`firing` `16:09:47.897Z` & `16:09:57.899Z`); scaling back to `2` cleared Alertmanager (`0` active) and delivered `resolved` webhooks (`16:10:27.898Z`).
- **Grafana:** `11.3.0` (`database=ok`), `Prometheus` datasource tested green (`Successfully queried the Prometheus API.`), `10`-panel dashboard (`uid: cia3-app-obs`), **`0` duplicate UID/title log warnings**.

---

## 6. Known Environment Scope & Honest Limitations
1. **`metrics-server` is not installed** on Docker Desktop's built-in cluster (`apiservice v1beta1.metrics.k8s.io NotFound`), so CPU-based HPA is intentionally omitted; horizontal scaling (`2 <-> 3`) is demonstrated via `kubectl scale`.
2. **Docker Desktop Kind-mode networking:** NodePorts (`30180`–`30199`) bind inside container `desktop-control-plane` (`172.24.0.2`), so Windows browser access uses `.\scripts\start_tunnels.ps1` (`kubectl port-forward` on `127.0.0.1:8180`, `:9190`, `:9193`, `:9199`, `:3130`).
3. **In-memory Webhook store:** `cia3-webhook-receiver` stores up to `50` Alertmanager payloads in RAM (`emptyDir`/stateless Pod) for classroom observability without external SMTP/Slack credentials.
4. **Static rule validation for `HighMemoryUsage`:** Verified via `promtool check rules` and loaded as `Inactive (0)` in Prometheus without deliberately forcing Pod OOMKill.

