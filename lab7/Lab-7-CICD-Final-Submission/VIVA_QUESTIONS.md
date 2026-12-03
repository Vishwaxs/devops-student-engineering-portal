# Lab Exercise 7 — Comprehensive Viva Questions & Answers (40 Q&A)

### Section A: CI/CD Fundamentals & Architecture

**Q1. What is the difference between Continuous Integration (CI), Continuous Delivery (CD), and Continuous Deployment?**  
Continuous Integration automates code checkout, dependency installation, build compilation, and automated testing on every commit. Continuous Delivery extends CI by packaging tested artifacts into release-ready deliverables (such as container images in GHCR), whereas Continuous Deployment automatically deploys every passing artifact into the target environment without manual gatekeeping—demonstrated by both our Jenkins Build `#1` and GitHub Actions `deploy-and-verify` job.

**Q2. Why did we implement both Jenkins and GitHub Actions in this submission?**  
Implementing both compares an on-premise/self-hosted automation server architecture (**Jenkins LTS** executing a declarative `Jenkinsfile` locally on Windows + Docker) against a cloud-hosted SaaS orchestrator (**GitHub Actions** running Ubuntu cloud CI/GHCR push plus a self-hosted Windows CD runner).

**Q3. How can a reviewer tell at a glance whether `http://localhost:8095` or `8096` came from Jenkins or GitHub Actions?**  
Both deployments run identical source code (`src/server.js`) and the same multi-stage `Dockerfile`, while build arguments (`DEPLOY_SOURCE`, `BUILD_NUMBER`, `GIT_COMMIT`) and runtime `-e ENVIRONMENT=...` configure the UI dynamically: Jenkins (`:8095`) renders Royal Blue (`#2563eb`, `jenkins-docker`) and GitHub Actions (`:8096`) renders Emerald Green (`#059669`, `github-actions-cd`).

**Q4. Why do `package.json`, `Jenkinsfile`, and `.github/workflows/lab7-cicd.yml` inject `GIT_COMMIT` and `BUILD_NUMBER`?**  
Traceability: any running instance immediately exposes exact Git SHA (`2221899`) and pipeline build number (`#1` / `#2`) via `/`, `/version`, `/api/info`, and `/healthz` without SSHing into containers or inspecting build logs manually.

**Q5. Why did our build script generate `dist/build-info.json` when Express already serves JS directly without TypeScript transpilation?**  
`scripts/build.js` validates syntax across `server.js` and `app.test.js` (`node --check`), asserts required runtime files exist (`package.json`, `package-lock.json`, `src/public/style.css`), and emits an immutable build provenance manifest (`dist/build-info.json`) archived by both Jenkins (`archiveArtifacts`) and GitHub Actions (`actions/upload-artifact@v4`).

---

### Section B: Application & Automated Testing

**Q6. Explain the role of all five HTTP endpoints in `src/server.js`.**  
`/` serves the HTML pipeline telemetry dashboard; `/healthz` provides Docker `HEALTHCHECK` liveness verification (`status: UP`); `/ready` exposes readiness state; `/version` outputs lightweight version/commit metadata while incrementing `requestsServed`; and `/api/info` exposes Node runtime version, RSS memory (`MB`), uptime, hostname, and request count.

**Q7. Why does `server.js` export `createApp(overrides = {})` instead of binding the port at module import time?**  
Exporting an isolated Express factory lets `tests/app.test.js` mount ephemeral test servers on port `0` (`127.0.0.1`) with injected test metadata (`AutomatedTest`, `1.0.0-test`), preventing port collisions with live containers and enabling clean teardown (`server.close`).

**Q8. Why does `server.js` use `escapeHtml()` on interpolated HTML values?**  
Even though `DEPLOY_SOURCE`, `ENVIRONMENT`, and `BUILD_NUMBER` usually come from pipeline config, HTML escaping (`&`, `<`, `>`, `"`) prevents reflected HTML/XSS injection if unexpected metadata characters appear.

**Q9. Why did we use Node.js's built-in `node --test` and `node:assert/strict` instead of Jest or Mocha?**  
Node 22 natively provides `node:test` with TAP (`--test`) reporting and zero external devDependencies, keeping the `package-lock.json` footprint tiny (`68` Express packages total) and reducing CI supply-chain attack surface and install time.

**Q10. Why does CI run `npm ci --no-audit --no-fund` instead of `npm install`?**  
`npm ci` enforces a strict match against `package-lock.json`, fails immediately if the lockfile is out of sync, removes any stale `node_modules/`, and guarantees deterministic dependency versions across developer machines, Ubuntu cloud runners, and Windows Jenkins builds.

---

### Section C: Docker Multi-Stage Packaging

**Q11. Why does `docker/Dockerfile` use a two-stage build (`builder` and `runner`)?**  
Stage 1 (`builder`) installs npm dependencies cleanly from `package.json` + `package-lock.json`. Stage 2 (`runner`) copies only `/app/node_modules`, `package.json`, and `src/`, keeping build-time caches and temp artifacts out of the final `199MB` `node:20-alpine` runtime image.

**Q12. Why did we use `npm ci --omit=dev` inside the `builder` stage?**  
Production containers only need Express runtime dependencies—excluding dev tools lowers image size, attack surface, and CVEs.

**Q13. Why does the Dockerfile run `USER node` before `EXPOSE 8080` and `CMD`?**  
Principle of least privilege: running Node.js as non-root `node` instead of UID `0` mitigates container escape impact if an application vulnerability is exploited.

**Q14. Explain how `ARG` and `ENV` work together in `docker/Dockerfile`.**  
`ARG` declares build-time parameters passed via `--build-arg` (`APP_VERSION`, `DEPLOY_SOURCE`, `BUILD_NUMBER`, `GIT_COMMIT`), which exist only during `docker build`. Assigning them to `ENV` persists those values into every runtime container started from that image.

**Q15. How does Docker verify container health autonomously, and what does `STATUS: Up ... (healthy)` prove?**  
The `HEALTHCHECK` instruction runs `wget --no-verbose --tries=1 --spider http://127.0.0.1:8080/healthz` every 15s (3 retries). Docker marks the container `(healthy)` only when the Node HTTP server actively responds `200 OK`, proving both container process startup and app responsiveness.

**Q16. Why are there `.dockerignore` files in both `application/` and `docker/`?**  
Excluding `node_modules/`, `dist/`, `.git/`, `.log`, and evidence images shrinks Docker build context transfer to `~41 KB` and prevents host platform binaries from overwriting Alpine container packages.

---

### Section D: Jenkins Declarative Pipeline

**Q17. What is the difference between Declarative Pipeline (`pipeline { ... }`) and Scripted Pipeline in Jenkins?**  
Declarative Pipeline enforces structured blocks (`agent`, `options`, `environment`, `stages`, `post`) validated before execution, making pipelines readable and supporting visual stage graphs; Scripted Pipeline embeds raw imperative Groovy blocks with fewer guardrails.

**Q18. Why did our Jenkins job use `Pipeline script from SCM` instead of inline script in the Jenkins UI?**  
Storing `Jenkinsfile` inside Git alongside the application enables version control, code review, branch isolation (`*/feature/lab-7-cicd`), and identical reproducibility across Jenkins controllers.

**Q19. What does `Lightweight checkout` do in Jenkins SCM configuration?**  
Instead of cloning the entire Git history on the controller just to read `Jenkinsfile`, Jenkins fetches only the single `Jenkinsfile` over Git/HTTP first before provisioning an executor workspace.

**Q20. Why did we choose native `jenkins.war` on Java 21 LTS (`D:\jenkins-lab7`) rather than a Dockerized Jenkins container?**  
During environment setup, Docker Desktop's Linux disk on `C:` encountered an `input/output error` extracting large Java container images (`jenkins/jenkins:lts-jdk21`). Installing official `jenkins.war` natively on `D:\jenkins-lab7` with Java 21 LTS kept `C:` disk pressure low while running identical `Jenkinsfile` builds directly against Windows Docker Desktop.

**Q21. Why did our `Jenkinsfile` use port `8085` for Jenkins and `8095` for the deployed app?**  
Port `8080` on localhost was already bound by an existing `airflow-ecommerce` webserver container, so isolating Jenkins controller to `8085`, Jenkins-deployed container to `8095`, and GitHub Actions-deployed container to `8096` avoids conflicts and lets both pipelines run simultaneously.

**Q22. Why did we adapt `Jenkinsfile` steps from `sh` to `bat`?**  
Because our native Jenkins controller executes directly on Windows 11 rather than a Linux container; `bat` is built directly into Jenkins Durable Task without needing extra shell plugins, while `powershell -NoProfile -ExecutionPolicy Bypass -File ...` invokes `verify_deployment.ps1`.

**Q23. Why does Jenkins `Deploy` use `docker rm -f lab7-portal-jenkins >nul 2>&1 || ver >nul` instead of `|| exit /b 0`?**  
In Windows `cmd.exe`, placing `|| exit /b 0` on the first line of a multi-line script aborts the entire `bat` block early if the container doesn't exist yet! Resetting `ERRORLEVEL` via `ver >nul` (or separate `bat` calls as implemented) allows `docker run` to proceed reliably on both first builds and re-deploys.

**Q24. What do `options { timestamps(); disableConcurrentBuilds() }` accomplish?**  
`timestamps()` prefixes every console line with exact ISO/wall-clock execution timestamps for debugging duration bottlenecks, and `disableConcurrentBuilds()` queues overlapping runs so two builds don't contend for container name `lab7-portal-jenkins` or host port `8095`.

**Q25. What does `archiveArtifacts artifacts: "${APP_DIR}/dist/build-info.json", fingerprint: true` achieve?**  
It stores `dist/build-info.json` outside the mutable workspace under Build `#1` artifacts and computes a cryptographic MD5 fingerprint so Jenkins tracks artifact provenance permanently.

**Q26. What does `post { failure { ... } }` handle in Jenkins?**  
Even when deployment or verification fails, `post { failure }` automatically grabs `docker logs lab7-portal-jenkins --tail 30` so root-cause crashes remain visible right in Jenkins console history.

---

### Section E: GitHub Actions, GHCR & Self-Hosted Runners

**Q27. Explain why `.github/workflows/lab7-cicd.yml` splits execution across `ubuntu-latest` and `[self-hosted, Windows]`.**  
Stateless CI compilation, test execution, and Docker image pushing to GHCR happen reliably on ephemeral GitHub-hosted Ubuntu VMs in the cloud, while deploying onto local Windows `http://localhost:8096` bridges GitHub's cloud control plane onto our local Docker host via the self-hosted runner `vishwas-win11-lab7`.

**Q28. Why do `package-and-push` and `deploy-and-verify` use `needs:` and job `outputs:`?**  
`needs: build-and-test` guarantees container images are never built or pushed when tests fail, and `needs: package-and-push` passes the exact computed immutable tag `needs.package-and-push.outputs.image_tag` (`ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899`) to deployment instead of racing a mutable `:latest` tag.

**Q29. Why must `github.repository_owner` (`Vishwaxs`) be lowercased via `tr '[:upper:]' '[:lower:]'` before building GHCR image tags?**  
OCI/Docker registry specifications strictly require lowercase repository names; pushing `ghcr.io/Vishwaxs/...` fails OCI validation cleanly caught before `docker/build-push-action`.

**Q30. How does `permissions: { contents: read, packages: write }` follow least-privilege security in GitHub Actions?**  
Instead of granting repository-wide write permissions or storing long-lived Personal Access Tokens in secrets, the ephemeral `GITHUB_TOKEN` receives write scope **only** inside `package-and-push` and read-only scope inside `deploy-and-verify`.

**Q31. What does `concurrency: group: lab7-cicd-${{ github.ref }}, cancel-in-progress: true` prevent?**  
Rapid consecutive pushes on `feature/lab-7-cicd` automatically cancel superseded older workflow runs so stale builds don't overwrite newer deployments on port `8096`.

**Q32. Why did GitHub Actions Run `#1` fail on the Windows self-hosted runner with `Get "https://ghcr.io/v2/": denied: denied`, and how was it fixed in Run `#2`?**  
First, the initial runner steps specified `shell: pwsh` (PowerShell 7+, not installed on the host — only Windows PowerShell 5.1 `powershell.exe` is present). Second, piping `$env:GHCR_TOKEN | docker login --password-stdin` in PowerShell 5.1 appends trailing `\r\n` (CRLF), corrupting the registry password exchange (`denied: denied`). Switching to `shell: powershell`, checking existing containers safely with `docker ps -aq`, and authenticating via official `docker/login-action@v3` resolved it completely (`Run #2` succeeded in `2m 1s`).

**Q33. Why do we have workflow YAML at both `.github/workflows/lab7-cicd.yml` and `lab7/Lab-7-CICD-Final-Submission/.github/workflows/cicd.yml`?**  
GitHub Actions requires workflows to live at repository root `.github/workflows/` to execute automatically on push, while maintaining an identical byte-for-byte synced copy inside `lab7/Lab-7-CICD-Final-Submission/` ensures the standalone submitted ZIP archive remains self-contained and complete.

**Q34. Why did Docker Desktop initially stop when launched in a sub-command, and how is that avoided during live execution?**  
Launching `Docker Desktop.exe` inside a short-lived non-interactive command attaches its backend processes to that command's Windows Job Object, terminating them on exit. Running Docker Desktop directly from Windows Start Menu (or inside a persistent keepalive process) keeps `com.docker.backend` alive independently.

**Q35. Is there any security risk in using a self-hosted runner on public repositories?**  
Yes—never enable self-hosted runners on public repositories accepting untrusted external Pull Requests, because malicious PR workflow edits execute locally on host machines! Our workflow triggers restrictively on `push` to `feature/lab-7-cicd` + `workflow_dispatch`, and runner tokens/sessions are excluded from commits and submission archives.

---

### Section F: Security, Verification & Hygiene

**Q36. Why did we NOT use `--restart unless-stopped` vs `--rm` on deployed containers?**  
Using `-d --restart unless-stopped` ensures long-lived CI/CD service availability across Docker engine restarts (verified over 6+ hours uptime after sleep cycles), while `--rm` suits ephemeral one-off batch tasks only.

**Q37. How does `verify_deployment.ps1` ensure the pipeline didn't falsely pass before Express started listening?**  
It retries `/healthz` up to 15 times (2s interval = 30s grace window) checking `"status": "UP"` and explicitly asserts `info.deploySource -eq $ExpectedSource`, catching stale containers or crashed boots automatically.

**Q38. What sensitive files/secrets exist locally during Lab 7 execution, and how are they kept safe?**  
`D:\jenkins-lab7\home\secrets\initialAdminPassword`, GitHub runner `.credentials`/registration tokens in `D:\actions-runner-lab7`, and temporary `$GITHUB_TOKEN` are never stored inside Git (`lab7/.gitignore`), never embedded in documentation/screenshots, and excluded from `Lab-7-CICD-Final-Submission.zip`.

**Q39. Why does `lab7/.gitignore` exclude `node_modules/`, `dist/`, `*.zip`, and `evidence/` from Git?**  
Following clean Git hygiene, committed code tracks source files, `package-lock.json`, `Dockerfile`, `Jenkinsfile`, and scripts while excluding generated dependencies (`node_modules/`), build outputs (`dist/`), binary packages (`*.zip`), and multi-megabyte screenshot archives from source repository bloat.

**Q40. If the faculty asks you to modify the app text and watch CI/CD deploy the change automatically, what happens?**  
Editing HTML/JSON output in `src/server.js`, incrementing/pushing to `feature/lab-7-cicd` triggers GitHub Actions Run `#3` (Ubuntu build/test -> GHCR `sha-...` push -> Windows runner deploys updated Emerald Green container on `:8096`), while clicking **Build Now** in Jenkins pulls the new commit and deploys the updated Royal Blue container on `:8095`.
