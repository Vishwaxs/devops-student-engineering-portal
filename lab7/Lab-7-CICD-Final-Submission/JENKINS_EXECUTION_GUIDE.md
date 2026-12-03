# Jenkins CI/CD Execution Guide

This guide documents the exact Jenkins LTS setup and declarative pipeline execution used on Windows 11 for Lab Exercise 7.

---

## 1. Environment Choice: Native Java 21 Controller on `D:\jenkins-lab7`

1. During setup, pulling the `jenkins/jenkins:lts-jdk21` container image encountered a host `C:` free-space/containerd I/O failure.
2. To preserve system drive stability without affecting container builds (`docker build`), the official `jenkins.war` (`Jenkins 2.580.3`) was deployed natively on **Java 21.0.11 LTS** on `D:` (`JENKINS_HOME=D:\jenkins-lab7\home`) on port **`8085`** (avoiding port `8080`, already used by `airflow-ecommerce-2547255-airflow-webserver-1`).
3. This preserves full `Jenkinsfile` automation against the local Docker Desktop Linux engine (`29.4.0`).

---

## 2. Starting & Accessing Jenkins

```powershell
$env:JENKINS_HOME = "D:\jenkins-lab7\home"
java "-DJENKINS_HOME=D:\jenkins-lab7\home" -jar "D:\jenkins-lab7\jenkins.war" --httpPort=8085
```

- Web UI URL: `http://localhost:8085`
- Unlock secret path (never commit or include in reports): `D:\jenkins-lab7\home\secrets\initialAdminPassword`
- Installed suggested plugins (`92` plugins, including `workflow-aggregator`, `git`, `pipeline-graph-view`, `timestamper`, `ws-cleanup`, `pipeline-stage-step`).

---

## 3. Pipeline Job Configuration (`lab7-cicd-pipeline`)

- **Item Type:** Pipeline
- **Definition:** `Pipeline script from SCM`
- **SCM:** `Git`
- **Repository URL:** `https://github.com/Vishwaxs/devops-student-engineering-portal.git`
- **Branch Specifier:** `*/feature/lab-7-cicd`
- **Script Path:** `lab7/Lab-7-CICD-Final-Submission/jenkins/Jenkinsfile`
- **Lightweight Checkout:** Enabled

---

## 4. Pipeline Stages Implemented (`jenkins/Jenkinsfile`)

| # | Stage Name | Key Action |
|---|---|---|
| 1 | `Checkout` | Resolves `GIT_COMMIT_SHORT` via `@git rev-parse --short HEAD` (`2221899`) |
| 2 | `Install Dependencies` | Runs `npm ci --no-audit --no-fund` inside `application/` (`68` packages, deterministic lockfile install) |
| 3 | `Build` | Runs `npm run build` with `GIT_COMMIT`, `BUILD_NUMBER`, `DEPLOY_SOURCE=Jenkins`; archives `dist/build-info.json` |
| 4 | `Test` | Runs `npm test` (`node --test tests/app.test.js` — 5/5 TAP assertions) |
| 5 | `Docker Package` | Builds `docker/Dockerfile` tagging `lab7-cicd-portal:jenkins-1` and `jenkins-latest` |
| 6 | `Deploy` | Removes previous `lab7-portal-jenkins` if present; starts detached container on port `8095` (`-p 8095:8080`, `-e ENVIRONMENT=jenkins-docker`) |
| 7 | `Verify Deployment` | Invokes `scripts/verify_deployment.ps1 -BaseUrl "http://127.0.0.1:8095" -ExpectedSource "Jenkins"` |

---

## 5. Observed Execution Result (Build `#1`)

- **Status:** `SUCCESS` (`28 sec`)
- **Archived Artifact:** `build-info.json` (`208 B`, `"deploySource": "Jenkins"`, `"buildNumber": "1"`, `"gitCommit": "2221899"`)
- **Live Verification Output (`127.0.0.1:8095`):**
  - `/healthz`: `{"status":"UP","check":"liveness","deploySource":"Jenkins","buildNumber":"1","version":"1.0.0",...}`
  - `/api/info`: `{"app":"MCA DevOps Lab 7 - CI/CD Portal","version":"1.0.0","deploySource":"Jenkins","buildNumber":"1","gitCommit":"2221899","environment":"jenkins-docker","host":"fdd7561931c3",...}`
- **Browser Visual Check:** Royal Blue (`#2563eb`) theme at `http://localhost:8095` (`evidence/browser/01_jenkins_deployed_app_8095.png`).
