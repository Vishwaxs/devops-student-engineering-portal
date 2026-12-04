# Implementation Guide — CIA-3 End-to-End DevOps Mini Project

**Branch:** `feature/cia3-end-to-end-devops` | **Namespace:** `cia3-devops` | **Helm Release:** `cia3-portal`

---

## 1. Application & Multi-Stage Containerization (`app/`, `docker/`)

- **Express & `prom-client` (`app/src/server.js`, `utils.js`, `views.js`):**
  - Exports `createApp(overrides)` and disables `x-powered-by` while enforcing `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
  - Exposes `/`, `/healthz`, `/ready` (returns `503` while draining on `SIGTERM`), `/version`, `/api/info`, `/config`, `/secret-status` (boolean presence only with `Cache-Control: no-store`, never exposing secret strings), `/work?delayMs=`, `/simulate-error` (`500`), and `/metrics`.
  - Initializes `app_http_requests_total`, `app_http_errors_total` (pre-initialized to `0` for `GET /simulate-error 500`), `app_http_request_duration_seconds`, and default Node.js/process metrics tagged with `service: 'cia3-portal'` and `pod: config.podName`.
- **Webhook Receiver (`app/webhook-receiver.js`):** Listens on `PORT/WEBHOOK_PORT` (`9099`), stores up to 50 Alertmanager JSON deliveries in memory (`POST /alerts`), and serves `/` HTML + `/api/alerts` JSON + `/healthz`.
- **Docker Build (`docker/Dockerfile`):** Two-stage `node:20-alpine` build running `npm ci --omit=dev` and `node scripts/build.js` (`dist/build-info.json`) in `builder`, then copying runtime artifacts into a minimal runtime image executing as non-root `USER node` (UID `1000`) with a port-aware `HEALTHCHECK`.

---

## 2. Automated CI/CD Pipeline (`.github/workflows/cia3-cicd.yml`)

Triggered on pushes to `feature/cia3-end-to-end-devops` (`cia3-end-to-end-project/**` or `.github/workflows/cia3-cicd.yml`) and `workflow_dispatch`:
1. **`ci-build-and-test` (`ubuntu-latest`):** Node `22`, `npm ci`, `npm run lint`, `npm audit --omit=dev --audit-level=high`, `npm run build` (`dist/build-info.json`), `npm test` (`5/5` `node:test`), `helm lint --strict`, `helm template` check, and YAML/JSON validation.
2. **`docker-build-and-push` (`ubuntu-latest`):** Builds the multi-stage container image (`build-args` for commit SHA, build number, and `DEPLOY_SOURCE=GitHub Actions`) and pushes `ghcr.io/vishwaxs/cia3-student-portal:sha-<7char>`, `:v1.0.0`, and `:latest` to GHCR.
3. **`deploy-and-verify` (`[self-hosted, Windows]` runner `vishwas-win11-lab7`):** Logs into GHCR via `${{ secrets.GITHUB_TOKEN }}`, pulls the exact `:sha-<7char>` image, imports it into the local Kind cluster `containerd` store via binary `cmd /c` pipe, creates/updates namespace `cia3-devops` and secret `cia3-app-secrets`, applies `monitoring/` via Kustomize, updates `cia3-webhook-receiver` image, runs `helm upgrade --install cia3-portal`, verifies all deployments, probes live endpoints via temporary port-forwards, writes `$GITHUB_STEP_SUMMARY`, and logs out of GHCR (`if: always()`).

---

## 3. Kubernetes Orchestration & Helm Packaging (`helm/cia3-portal/`, `kubernetes/`)

- **Helm Chart (`helm/cia3-portal/`):** `Chart.yaml` (`apiVersion: v2`, `version: 1.0.0`) renders:
  - `serviceaccount.yaml`: `cia3-portal-sa` (`automountServiceAccountToken: false`).
  - `configmap.yaml`: `cia3-portal-config` (`APP_NAME`, `ENVIRONMENT`, `APP_COURSE`, `APP_MESSAGE`, `LOG_LEVEL`).
  - `deployment.yaml`: `replicas: 2`, `RollingUpdate` (`maxSurge: 1`, `maxUnavailable: 0`), `checksum/config` sha256 annotation, Prometheus Pod scrape annotations, Downward API (`POD_NAME`, `POD_NAMESPACE`, `POD_IP`, `NODE_NAME`), `preStop` `sleep 5`, `/ready` & `/healthz` probes, `requests: 50m/64Mi`, `limits: 200m/128Mi`, `runAsUser: 1000`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, plus external `Secret` (`cia3-app-secrets`) mounted via `secretKeyRef` and `/etc/app-secrets` read-only volume.
  - `service.yaml`: `cia3-portal-svc` (`type: NodePort`, `80 -> 8080`, `nodePort: 30180`).
  - `job.yaml`: Helm `post-install,post-upgrade` smoke Job `cia3-portal-smoke-job` (`busybox:1.36`, `runAsUser: 65534`, `readOnlyRootFilesystem: true`) polling `/ready` and `/version`.
  - `cronjob.yaml`: `cia3-health-audit` (`* * * * *`, `concurrencyPolicy: Forbid`) logging single-line JSON health + `/api/info` telemetry.

---

## 4. Kubernetes-Native Observability (`monitoring/`)

Applied declaratively via `kubectl apply -k monitoring/` (`kustomization.yaml` with `disableNameSuffixHash: true`):
- **Prometheus (`prom/prometheus:v2.54.1`):** Uses `ServiceAccount` + `Role` + `RoleBinding` (`cia3-prometheus`) to discover `cia3-portal-pods` by Pod IP (`prometheus.io/scrape="true"`) alongside `cia3-portal-service` and `prometheus` self-scrape (`5s` interval). Evaluates 4 rules in `alert-rules.yml`: `ApplicationDown`, `ReplicasDegraded`, `HighErrorRate`, and `HighMemoryUsage`.
- **Alertmanager (`prom/alertmanager:v0.27.0`) & Webhook Receiver:** Groups alerts (`group_wait: 5s`, `group_interval: 10s`, `repeat_interval: 1m`) and delivers `firing` + `resolved` payloads (`send_resolved: true`) to `http://cia3-webhook-svc.cia3-devops.svc.cluster.local:9099/alerts`.
- **Grafana (`grafana/grafana:11.3.0`):** Provisioned with `Prometheus` default datasource (`http://cia3-prometheus-svc:9090`) and single dashboard `CIA-3 - Kubernetes Application Observability` (`uid: cia3-app-obs`, `10` panels).

