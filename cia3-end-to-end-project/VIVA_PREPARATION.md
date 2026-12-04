# Viva Preparation — 55 Project-Grounded Questions & Answers (CIA-3)

## DevOps Lifecycle & Architecture (1–5)
1. **What problem does your CIA-3 project solve?**  
   It integrates source control, automated CI/CD, multi-stage container packaging, Helm/Kubernetes orchestration, and Prometheus/Alertmanager/Grafana observability into one automated pipeline for the Student Engineering Portal.
2. **Walk through the path of a commit in your repository.**  
   A push to `feature/cia3-end-to-end-devops` runs Ubuntu CI checks and Helm linting, builds/pushes a multi-stage image to GHCR, and triggers our self-hosted Windows runner to deploy into local Kind Kubernetes via Helm and Kustomize.
3. **Why did you deploy Prometheus, Alertmanager, and Grafana inside Kubernetes instead of Docker Compose?**  
   Running them inside namespace `cia3-devops` enables native Kubernetes Pod Service Discovery (`role: pod`), internal Service DNS routing, and unified cluster lifecycle management.
4. **How did you reuse earlier MCA DevOps labs without copying incompatibilities?**  
   We combined Lab 1–3 multi-stage non-root Node packaging, Lab 5 graceful shutdown/`RollingUpdate`/`preStop`, Lab 6 ConfigMaps/Secrets/Jobs/CronJobs/Helm checksum patterns, Lab 7 GHCR + self-hosted CI/CD, and Lab 8 `prom-client`/Alertmanager/Grafana in one non-colliding `cia3-devops` namespace.
5. **What license and attribution does the project carry?**  
   MIT License (`cia3-end-to-end-project/LICENSE`), attributed to Vishwas Vashishtha (`2547255`) and derived from `Vishwaxs/devops-student-engineering-portal`.

## Git & Version Control (6–10)
6. **Why did you develop on `feature/cia3-end-to-end-devops` instead of `main`?**  
   Keeping work on a dedicated feature branch isolates CIA-3 changes from earlier merged lab branches and cleanly triggers branch-scoped GitHub Actions CI/CD.
7. **Which directories are excluded by `.gitignore` and `.dockerignore`?**  
   `node_modules/`, `dist/`, `*.zip`, `*.log`, `.env`, kubeconfigs, and non-example `*.secret.yaml` files so generated artifacts and credentials never enter Git or Docker contexts.
8. **How is code traceable back to a running Kubernetes Pod?**  
   CI injects `GIT_COMMIT` (`38dcaa0`) and `BUILD_NUMBER` into `dist/build-info.json` and container `ENV`, exposed live via `GET /version` and the `/` dashboard UI.
9. **What happens if someone edits only `Lab-5/` without touching CIA-3 files?**  
   The workflow's `paths:` filter (`cia3-end-to-end-project/**` and `.github/workflows/cia3-cicd.yml`) prevents unnecessary CI builds on unrelated directories.
10. **Why did your `README.md` document rollback history cleanly?**  
    Helm records immutable revision history (`Revision 1`, `2`, `3`), matching exact container image tags (`sha-38dcaa0` vs `v1.1.0`) back to Git commits.

## Docker & Container Security (11–18)
11. **Why use a multi-stage Dockerfile (`docker/Dockerfile`)?**  
    Stage 1 (`builder`) installs dependencies via `npm ci --omit=dev` and generates `dist/build-info.json`, keeping build-only files out of the final `runtime` stage (`205MB`).
12. **Why `npm ci --omit=dev` instead of `npm install`?**  
    `npm ci` enforces exact versions locked in `package-lock.json` and omits dev dependencies for deterministic, minimal production builds.
13. **How do you prove the container runs non-root?**  
    `Dockerfile` specifies `USER node` (UID `1000`), verified via `id` (`uid=1000(node)`) and enforced in Kubernetes with `runAsNonRoot: true`, `runAsUser: 1000`, `allowPrivilegeEscalation: false`, and `capabilities.drop: ["ALL"]`.
14. **Why does the same image power both the Portal and Webhook Receiver?**  
    `Dockerfile` copies both `src/server.js` (default `CMD`) and `webhook-receiver.js`, and its `HEALTHCHECK` expands `${PORT:-8080}` so overriding `PORT=9099` and `command` avoids maintaining duplicate images.
15. **What security headers does Express set?**  
    `applySecurityHeaders` disables `X-Powered-By` and sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
16. **How does `server.js` prevent XSS on rendered HTML pages?**  
    All dynamic strings in `views.js` and `webhook-receiver.js` pass through `escapeHtml()`, verified in `tests/app.test.js` (`<img src=x onerror=...>` test).
17. **What happens when Kubernetes stops a container with `SIGTERM`?**  
    `attachGracefulShutdown` sets `state.isReady = false` (so `/ready` returns `503`), pairs with Kubernetes `preStop: sleep 5`, closes open HTTP connections, and exits with code `0`.
18. **Why did `cmd /c` fix image import into Kind `containerd` on Windows?**  
    PowerShell 5.1 text-encodes pipeline streams, corrupting raw tar bytes; running `docker save | ctr images import` inside `cmd /c` preserves binary streams cleanly.

## CI/CD & GitHub Actions (19–25)
19. **Why use GitHub Actions as the primary pipeline here instead of Jenkins?**  
    GitHub Actions natively runs cloud lint/tests on Ubuntu, pushes directly to GHCR with short-lived `${{ secrets.GITHUB_TOKEN }}`, and connects cleanly to our Windows runner without extra server maintenance.
20. **How can GitHub Actions deploy to a Kubernetes cluster running on a local laptop?**  
    Cloud `ubuntu-latest` cannot reach private `127.0.0.1:54819`; Job 3 runs on `[self-hosted, Windows]` (`vishwas-win11-lab7`) where local `kubectl`, `helm`, and Kind `containerd` are reachable.
21. **How are GHCR credentials handled securely on the self-hosted runner?**  
    `deploy-and-verify` authenticates using ephemeral `${{ secrets.GITHUB_TOKEN }}` (`packages: read`) and runs `docker logout ghcr.io` (`if: always()`) afterwards.
22. **What security checks run before building the Docker image?**  
    `npm run lint` (`node --check`), `npm audit --omit=dev --audit-level=high`, `npm test` (`5/5` tests), `helm lint --strict`, and YAML/JSON validation.
23. **Why push both `:sha-<7char>` and `:latest` tags?**  
    Immutable `:sha-<7char>` tags guarantee deterministic Kubernetes rollouts (`--set image.tag=sha-$shortSha`) and clean rollbacks without tag caching ambiguity.
24. **Why refresh `$env:PATH` inside the self-hosted PowerShell job?**  
    Long-running runner processes cache startup environment variables; reading Machine + User `Path` dynamically ensures newly installed `helm.exe` is found.
25. **How does the CI workflow verify deployment beyond checking pod status?**  
    It opens temporary port-forwards inside `try/finally` and asserts HTTP `200` on `/healthz`, `/ready`, exact `gitCommit` on `/version`, `secretConfigured: true` on `/secret-status`, Prometheus metrics/UP targets, Alertmanager status, and Grafana's `10` panels.

## Kubernetes, Helm, Jobs & CronJobs (26–39)
26. **Why isolate everything inside namespace `cia3-devops`?**  
    Namespace isolation prevents name and Service collisions with earlier Lab 5 (`devops-lab5`) workloads and scopes Prometheus RBAC strictly to `cia3-devops`.
27. **What is the difference between `livenessProbe` (`/healthz`) and `readinessProbe` (`/ready`)?**  
    `/healthz` checks if the process is alive (restarting on repeated failures); `/ready` checks if the Pod should receive Service traffic (returning `503 DRAINING` during shutdown).
28. **Why configure `RollingUpdate` with `maxSurge: 1` and `maxUnavailable: 0`?**  
    Kubernetes creates and warms a new healthy Pod (`READY`) before terminating any old Pod, ensuring zero dropped user requests during upgrades.
29. **What does the `checksum/config` annotation in `templates/deployment.yaml` do?**  
    It embeds the SHA-256 hash of `configmap.yaml` into Pod metadata so updating ConfigMap values triggers an automatic rolling restart cleanly.
30. **How are Secrets protected in both Kubernetes YAML and application routes?**  
    `secret-example.yaml` holds only placeholders, runtime `cia3-app-secrets` is created imperatively in `deploy` scripts/workflows, and `/secret-status` exposes only boolean presence (`true/false`) with `Cache-Control: no-store`.
31. **What does the Downward API inject into `cia3-portal` Pods?**  
    `POD_NAME`, `POD_NAMESPACE`, `POD_IP`, and `NODE_NAME`, rendered on `/` and `/api/info` to prove load balancing across Pods.
32. **Why set explicit `requests` (`50m/64Mi`) and `limits` (`200m/128Mi`)?**  
    Guarantees scheduler baseline CPU/memory reservation while preventing a runaway container from starving cluster neighbors.
33. **Why did we specify `runAsUser: 1000` on Portal Pods and `65534` on BusyBox Jobs?**  
    Kubernetes cannot verify numeric non-root UIDs from non-numeric image usernames like `USER node` unless `runAsUser` is declared; BusyBox defaults to root unless `65534` (`nobody`) is set.
34. **What purpose does `cia3-portal-smoke-job` serve?**  
    As a `post-install,post-upgrade` Helm hook Job (`before-hook-creation`), it polls `http://cia3-portal-svc.cia3-devops.svc.cluster.local/ready` and `/version` inside the cluster network after every Helm release change.
35. **Why are `app: cia3-portal` labels omitted from Job and CronJob Pod templates?**  
    Adding `app: cia3-portal` would cause `cia3-portal-svc` selector to route live web traffic to BusyBox Job/CronJob containers instead of Express Pods.
36. **What does CronJob `cia3-health-audit` do and why `concurrencyPolicy: Forbid`?**  
    Every minute it queries `/healthz` and `/api/info` and logs structured JSON telemetry; `Forbid` stops overlapping audit Jobs if one stalls.
37. **How does `NodePort 30180` work vs `kubectl port-forward 8180:80` on Docker Desktop Kind?**  
    `30180` exposes the Service on the Kind node (`desktop-control-plane`), while `port-forward` tunnels cluster Service traffic directly onto `127.0.0.1:8180` on Windows without colliding with `:8080`.
38. **What happened during `helm upgrade` to `v1.1.0` and `helm rollback 1`?**  
    Upgrade updated image tag to `v1.1.0` and ConfigMap `checksum/config` (Revision `2`, emerald UI); `helm rollback 1` restored Revision `1`'s `sha-38dcaa0` blue `v1.0.0` Pods cleanly as Revision `3`.
39. **How was Kubernetes Pod self-healing verified?**  
    Deleting Pod `cia3-portal-65545f9cc6-5m9q7` prompted the ReplicaSet controller to immediately launch replacement `cia3-portal-65545f9cc6-bcbnz` (`1/1 Running`).

## Prometheus, Alertmanager & Grafana (40–55)
40. **How does `prom-client` expose application metrics without external agents?**  
    Express middleware increments `app_http_requests_total`, `app_http_errors_total`, and `app_http_request_duration_seconds` per request and serves them at `GET /metrics`.
41. **Why implement `normalizeRoute()` before incrementing Prometheus labels?**  
    Arbitrary URLs like `/random-404` collapse to `/other`, bounding time-series label cardinality against memory explosion.
42. **Why pre-initialize `app_http_errors_total` to `0` at startup?**  
    Prometheus `rate(counter[1m])` needs at least two scraped timestamps to compute a slope; starting at `0` avoids missing-series gaps on the first 500 error.
43. **How does Prometheus discover newly scaled Pods automatically?**  
    `prometheus.yml` uses `kubernetes_sd_configs` (`role: pod` in `cia3-devops`) backed by scoped `Role`/`RoleBinding` on `pods`, `services`, and `endpoints`, scraping any Pod with annotation `prometheus.io/scrape="true"`.
44. **Why keep BOTH `cia3-portal-pods` (Pod SD) and `cia3-portal-service` (Service scrape) jobs?**  
    Pod SD gives per-Pod CPU/memory visibility and scales dynamically (`2 -> 3` Pods), while `cia3-portal-service` guarantees `up == 0` stays measurable when `replicas=0` removes all Pods.
45. **Explain the 4 alert rules in `alert-rules.yml`.**  
    `ApplicationDown` (service down or 0 pods for `10s`, critical), `ReplicasDegraded` (`< 2` ready pods for `15s`, warning), `HighErrorRate` (`> 15%` 5xx ratio over `1m` for `10s`, warning), and `HighMemoryUsage` (max Pod RSS `> 256 MiB` for `30s`, warning).
46. **How did you validate Prometheus and Alertmanager configs before cluster deploy?**  
    Mounted configs into `promtool check config`, `promtool check rules`, and `amtool check-config`, all returning `SUCCESS`.
47. **What is the role of Alertmanager vs Prometheus?**  
    Prometheus evaluates rules and fires raw alerts; Alertmanager groups (`group_by: ['alertname','severity','namespace']`), deduplicates, waits (`group_wait: 5s`), and dispatches notifications to receivers.
48. **How did you prove Alertmanager actually delivers notifications and resolution events?**  
    `cia3-webhook-receiver` (`:9099`) logged `6` live HTTP webhook payloads (`3 FIRING` + `3 RESOLVED` for `HighErrorRate`, `ApplicationDown`, and `ReplicasDegraded`).
49. **Why did PowerShell `@(Invoke-RestMethod .../api/v2/alerts?active=true).Count` return `1` when alerts were empty?**  
    In PowerShell 5.1, an empty JSON array `[]` deserializes to `$null`, and `@($null).Count` equals `1`; filtering via `.Where(...)` resolves that edge case.
50. **How did you test `HighErrorRate` while health probes and metrics scrapes were running?**  
    Probes + scrapes generate ~`1.5–2 req/s` of HTTP `200`, so sending `60` `/simulate-error` hits at `300ms` sustained a `~49%` 5xx ratio cleanly above `15%`.
51. **How is Grafana provisioned automatically without manual UI setup?**  
    `kustomization.yaml` generates ConfigMaps from `datasources/prometheus.yml` (`http://cia3-prometheus-svc:9090`), `dashboards.yml`, and `cia3-application-observability.json`.
52. **What bug from Lab 8 did you prevent in Grafana provisioning?**  
    Keeping exported snapshot JSONs out of `/var/lib/grafana/dashboards` prevented Grafana's duplicate UID/title provisioning warning (verified cleanly in `kubectl logs deployment/cia3-grafana`).
53. **What 10 panels appear on the Grafana dashboard (`cia3-app-obs`)?**  
    Availability (`up`), Ready App Pods, Active Firing Alerts, Total HTTP Requests, Total 5xx Errors, Request Rate by Route, 5xx Error Rate %, p95 & Mean Latency, Per-Pod CPU %, and Per-Pod Memory RSS & Heap.
54. **What does Grafana display when `deployment/cia3-portal` is scaled to `0`?**  
    `Application Availability` flips to red `DOWN`, `Ready App Pods` shows `0`, `Active Firing Alerts` displays `3`, and `5xx Error Rate` retains the spike graph before recovery restores green `UP` and `2` Pods.
55. **How would you clean up all CIA-3 resources safely without disturbing prior labs?**  
    Run `helm uninstall cia3-portal -n cia3-devops`, `kubectl delete -k .\monitoring`, and `kubectl delete namespace cia3-devops`, leaving `devops-lab5` and `lab8` untouched.

