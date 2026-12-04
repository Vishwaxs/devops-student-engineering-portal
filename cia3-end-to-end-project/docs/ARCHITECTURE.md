# System Architecture — CIA-3 End-to-End DevOps Mini Project

**Course:** 2026-5 MCA B-DevOps | **Student:** Vishwas Vashishtha (Reg. No. `2547255`)  
**Official Requirement:** *"Implement an end-to-end DevOps mini project integrating CI/CD, Kubernetes and monitoring."*  
**Project Root:** `cia3-end-to-end-project/` (Branch: `feature/cia3-end-to-end-devops`)

---

## 1. Selected Application & Provenance

- **Application:** `CIA-3 Student Engineering Portal` (`app/package.json` -> `cia3-student-portal`, MIT License)
- **Provenance & Attribution:** Adapted from `Vishwaxs/devops-student-engineering-portal` (Vishwas Vashishtha, MCA DevOps Labs 1–8; static Lab 1 baseline originally co-authored with Anushka and Varun Singh). No unfamiliar third-party application repo was cloned; consolidating the student portal adds full Prometheus instrumentation, graceful `SIGTERM` drain, build metadata, unit tests, and Kubernetes config/secret awareness in one lightweight `node:20-alpine` service (~140 MB).
- **Implemented HTTP Endpoints (`0.0.0.0:8080`):**
  - `GET /` — Server-rendered Student Engineering Portal dashboard showing Pod hostname, version, commit SHA, uptime, ConfigMap settings, request/error telemetry, and interactive controls.
  - `GET /healthz` — Liveness probe returning `200 OK` JSON `{ status, service, uptimeSeconds }`.
  - `GET /ready` — Readiness probe returning `200 OK` JSON `{ status, podName, version }` (returns `503` while draining on `SIGTERM`).
  - `GET /version` — Deployment release identification (`version`, `gitCommit`, `buildNumber`, `deploySource`, `podName`).
  - `GET /api/info` — Runtime telemetry & non-sensitive environment details.
  - `GET /config` — Non-sensitive `ConfigMap` inspection.
  - `GET /secret-status` — Boolean presence verification for mounted `Secret` keys (values redacted).
  - `GET /work?delayMs=...` — Simulated latency workload for histogram/p95 observation.
  - `GET /simulate-error` — Controlled HTTP `500` error trigger (for `HighErrorRate` alert verification) or `/simulate-crash`? *(Removed/avoided unsafe crash; outage test scales deployment or stops pod cleanly via Kubernetes).*
  - `GET /metrics` — Prometheus exposition format via `prom-client` (`app_http_requests_total`, `app_http_errors_total`, `app_http_request_duration_seconds`, and default Node/process metrics).

---

## 2. End-to-End Pipeline & Runtime Architecture

```text
                             DEVELOPER (Windows 11)
                                       |
                                       v
                 Git Branch: feature/cia3-end-to-end-devops
                   (github.com/Vishwaxs/devops-student-engineering-portal)
                                       |
                                       v
           +-------------------------------------------------------+
           |      GitHub Actions CI/CD (.github/workflows/cia3-cicd.yml)
           |                                                       |
           |  [Job 1: ci-build-and-test (ubuntu-latest)]           |
           |   - checkout, setup Node 22, npm ci                   |
           |   - static syntax check, unit tests (node --test)     |
           |   - npm audit, emit dist/build-info.json              |
           |   - helm lint helm/cia3-portal                        |
           |                           |                           |
           |                           v                           |
           |  [Job 2: docker-build-and-push (ubuntu-latest)]       |
           |   - Multi-stage Dockerfile (node:20-alpine, USER node)|
           |   - Build & push to ghcr.io/vishwaxs/cia3-student-portal
           |   - Tags: sha-<7char> and v1.x.x / latest             |
           |                           |                           |
           |                           v                           |
           |  [Job 3: deploy-and-verify (self-hosted Windows)]     |
           |   - Local runner vishwas-win11-lab7 reaches K8s API   |
           |   - Creates/updates Secret & ConfigMap                |
           |   - helm upgrade --install cia3-portal                |
           |   - Deploys monitoring stack & verifies rollout + HTTP|
           +-------------------------------------------------------+
                                       |
                                       v
        +-------------------------------------------------------------+
        | Kubernetes Cluster: docker-desktop (kind node v1.34.11)     |
        | Namespace: cia3-devops                                      |
        |                                                             |
        |  [Deployment: cia3-portal (replicas: 2)]                    |
        |   - Probes: /ready & /healthz | Resource requests/limits    |
        |   - Strategy: RollingUpdate (maxSurge:1, maxUnavailable:0)  |
        |   - ConfigMap + Secret | preStop drain & SIGTERM handler    |
        |          ^                                  |               |
        |          | NodePort :30180 / port-forward   | /metrics      |
        |          |                                  v               |
        |  [Service: cia3-portal-svc]        [Prometheus (:30190)]    |
        |          ^                          - K8s Pod SD + static   |
        |          |                          - Rules: PodDown,       |
        |  [CronJob: cia3-health-audit]         HighErrorRate,        |
        |  [Job: cia3-startup-smoke-test]       HighMemoryUsage       |
        |                                         |            |      |
        |                     +-------------------+            v      |
        |                     v                         [Grafana]     |
        |              [Alertmanager (:30193)]          (:30130)      |
        |                     |                         - Datasource  |
        |                     v (send_resolved: true)   - Dashboard   |
        |           [Webhook Receiver (:30199)]                       |
        +-------------------------------------------------------------+
```

---

## 3. Port, Namespace & Resource Allocation (Collision-Free)

All CIA-3 Kubernetes workloads reside in isolated namespace **`cia3-devops`**, keeping prior labs (`devops-lab5` on `:30080`, `lab7` Docker on `:8095/:8096`, `lab8` Docker Compose on `:8098/:9090/:9093/:9099/:3005`, `airflow` on `:8080`) untouched and conflict-free. Because Docker Desktop Kind (`desktop-control-plane`) binds `NodePort` ranges inside the cluster container rather than on Windows `localhost`, run `.\scripts\start_tunnels.ps1` for persistent Windows browser access:

| Component | K8s Resource Name | Cluster Port / NodePort | Windows Browser Link (`start_tunnels.ps1`) |
|---|---|---|---|
| Student Portal App | `cia3-portal-svc` | `80 -> 8080` (`NodePort: 30180`) | `http://127.0.0.1:8180` |
| Prometheus | `cia3-prometheus-svc` | `9090 -> 9090` (`NodePort: 30190`) | `http://127.0.0.1:9190` |
| Alertmanager | `cia3-alertmanager-svc` | `9093 -> 9093` (`NodePort: 30193`) | `http://127.0.0.1:9193` |
| Webhook Receiver | `cia3-webhook-svc` | `9099 -> 9099` (`NodePort: 30199`) | `http://127.0.0.1:9199` |
| Grafana | `cia3-grafana-svc` | `3000 -> 3000` (`NodePort: 30130`) | `http://127.0.0.1:3130` |

---

## 4. Security & Self-Learning Extensions Planned
Labelled **Additional Engineering and Self-Learning Implementation** in deliverables:
1. Multi-stage Docker build + non-root execution (`USER node`) + `npm ci --omit=dev` + `allowPrivilegeEscalation: false` securityContext.
2. Kubernetes Pod service discovery RBAC (`ServiceAccount`, `Role`, `RoleBinding` scoped strictly to `cia3-devops`).
3. Automated Helm template checksum annotation (`checksum/config`) forcing zero-downtime rolling updates on ConfigMap edits.
4. Security audit gate in CI (`npm audit --audit-level=high` + syntax/unit checks + image cleanup/logout on self-hosted runner).
5. End-to-end automated verification & self-healing outage recovery test inside Kubernetes.

