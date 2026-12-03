# GitHub Actions CI/CD Execution Guide

This guide documents the hybrid **GitHub Actions** pipeline in `.github/workflows/lab7-cicd.yml` (copied verbatim to `lab7/Lab-7-CICD-Final-Submission/.github/workflows/cicd.yml`), combining Ubuntu cloud CI + GHCR container publishing with automated Windows self-hosted CD deployment.

---

## 1. Workflow Triggers & Concurrency

- **Push Trigger:** Commits to branch `feature/lab-7-cicd` modifying `lab7/**` or `.github/workflows/lab7-cicd.yml`.
- **Manual Trigger:** `workflow_dispatch` for on-demand re-runs in the GitHub Actions UI.
- **Concurrency:** `group: lab7-cicd-${{ github.ref }}` with `cancel-in-progress: true` prevents stale overlapping deployments.

---

## 2. Three-Job Pipeline Architecture

| Job ID | Runner | Responsibilities | Artifacts / Outputs |
|---|---|---|---|
| `build-and-test` | `ubuntu-latest` | Checkout, Node 22 setup with npm cache, `npm ci`, `npm run build` (`dist/build-info.json`), `npm test` (5/5 tests) | Uploads artifact `lab7-build-info` (`329 B`) |
| `package-and-push` (`needs: build-and-test`) | `ubuntu-latest` | Computes lowercase GHCR repository `ghcr.io/vishwaxs/lab7-cicd-portal`, sets up Docker Buildx, logs into `ghcr.io` with `GITHUB_TOKEN`, builds `docker/Dockerfile` and pushes `:sha-2221899` + `:latest` | Output `image_tag`, GHCR package published, `.dockerbuild` record |
| `deploy-and-verify` (`needs: package-and-push`) | `[self-hosted, Windows]` (`vishwas-win11-lab7`) | Authenticates via `docker/login-action@v3`, pulls `ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899`, replaces container `lab7-portal-gh`, runs `docker run -d -p 8096:8080 -e ENVIRONMENT=github-actions-cd`, probes `/healthz` + `/api/info` via PowerShell, writes `$GITHUB_STEP_SUMMARY` | Live healthy container `lab7-portal-gh` on `http://localhost:8096` |

---

## 3. Self-Hosted Runner Setup (`D:\actions-runner-lab7`)

1. Registered Windows x64 runner v`2.338.2` named **`vishwas-win11-lab7`** on `https://github.com/Vishwaxs/devops-student-engineering-portal` with labels `self-hosted, Windows, X64, lab7`.
2. Started via `D:\actions-runner-lab7\run.cmd` showing `Connected to GitHub` and `Listening for Jobs`.
3. Note: Registration tokens are short-lived and credentials remain stored locally inside `D:\actions-runner-lab7\.runner` / `.credentials` — excluded from Git and archive deliverables.

---

## 4. Real Troubleshooting During Execution (Run `#1` → Run `#2`)

1. **Issue Observed in Run `#1` (`ecbb0ed`):** Initial pre-release workflow used `shell: pwsh` (not installed — only Windows PowerShell 5.1 `powershell.exe` exists) and raw `$env:GHCR_TOKEN | docker login ghcr.io --password-stdin`, which failed with `Error response from daemon: Get "https://ghcr.io/v2/": denied: denied` because Windows PowerShell's pipeline appends trailing CRLF (`\r\n`) to piped stdin passwords.
2. **Resolution (`2221899`):** Switched all runner shell steps to `shell: powershell`, declared explicit `permissions: contents: read, packages: read`, eliminated stderr failures on missing containers (`docker ps -aq` check before `docker rm -f`), and replaced raw stdin piping with `docker/login-action@v3`.
3. **Outcome in Run `#2` (`46970031830`):** Total duration **`2m 1s`** — all three jobs passed green (`24s` + `41s` + `43s`), `ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899` published as Public package, and `http://localhost:8096` verified `UP` with Emerald Green (`#059669`) UI (`Deploy Source: GitHub Actions`).
