# Live Faculty Demonstration & Viva Walkthrough Guide

Use this 5-minute sequence to demonstrate both CI/CD pipelines cleanly during viva or practical evaluation.

---

## 1. Pre-Demo 30-Second Readiness Check

Run these commands before your turn to verify Docker Desktop, Jenkins (`:8085`), both app containers (`:8095` & `:8096`), and the GitHub self-hosted runner are healthy:

```powershell
docker ps --filter "name=lab7-portal"
Invoke-RestMethod http://127.0.0.1:8095/healthz
Invoke-RestMethod http://127.0.0.1:8096/healthz
Invoke-WebRequest http://127.0.0.1:8085/login -UseBasicParsing | Select-Object StatusCode
```

If needed, start services:
- **Docker Desktop:** Launch Docker Desktop from Start Menu (the two containers have `--restart unless-stopped` and resume automatically).
- **Jenkins:** `java "-DJENKINS_HOME=D:\jenkins-lab7\home" -jar "D:\jenkins-lab7\jenkins.war" --httpPort=8085`
- **GitHub Self-Hosted Runner:** `cd D:\actions-runner-lab7; .\run.cmd`

---

## 2. Step-by-Step Live Walkthrough

### Part A — Show Running Applications First (Visual Impact)
1. Open Chrome tab 1: **`http://localhost:8095`** (Royal Blue banner)
   - Point out `Deployed by: Jenkins`, `Build Number: #1`, `Git Commit: 2221899`, `Environment: jenkins-docker`, `Liveness Probe: /healthz (200 OK)`.
2. Open Chrome tab 2: **`http://localhost:8096`** (Emerald Green banner)
   - Point out `Deployed by: GitHub Actions`, `Build Number: #2`, `Git Commit: 2221899`, `Environment: github-actions-cd`.
   - Explain that **both run from the exact same `server.js` + `Dockerfile`**, differentiated purely by CI/CD pipeline build/runtime metadata!

### Part B — Show Jenkins Pipeline & Re-Trigger Live
1. Open **`http://localhost:8085/job/lab7-cicd-pipeline/`**.
2. Click **`Stages`** (Pipeline Overview) to show the 7 green stages (`Checkout SCM` → `Checkout` → `Install Dependencies` → `Build` → `Test` → `Docker Package` → `Deploy` → `Verify Deployment`).
3. Click **`Build Artifacts`** (`build-info.json`) to show archived metadata.
4. Click **`Build Now`** (or trigger from UI) and watch Build `#2` complete in ~25–30 seconds and re-replace `lab7-portal-jenkins` cleanly with `#2`.

### Part C — Show GitHub Actions Cloud + Hybrid CD Pipeline
1. Open **`https://github.com/Vishwaxs/devops-student-engineering-portal/actions`**.
2. Open Run **`#2`** (`2221899`) showing the 3-job DAG (`build-and-test` on `ubuntu-latest` → `package-and-push` to GHCR → `deploy-and-verify` on `vishwas-win11-lab7`).
3. Open **Packages (`lab7-cicd-portal`)** to show the published multi-tagged image on `ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899`.
4. (Optional if internet is fast) Click **`Re-run all jobs`** or `Run workflow` on `feature/lab-7-cicd` while `D:\actions-runner-lab7\run.cmd` terminal window is visible.

---

## 3. Fallback Plan if Campus Internet Is Slow
- All Docker images (`lab7-cicd-portal:jenkins-1` and `ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899`), both running containers (`:8095` & `:8096`), Jenkins (`http://localhost:8085`), `evidence/` screenshots, and verbatim `jenkins_build_1_console.txt` run offline locally except triggering new GitHub cloud workflows.
- You can demonstrate `npm run build`, `npm test`, `docker build`, local Jenkins (`localhost:8085`), and `verify_deployment.ps1` completely offline!
