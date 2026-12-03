# Execution & Verification Report — Lab Exercise 7

**Student:** Vishwas Vashishtha (Reg. No. `2547255`) | **Course:** `2026-5 MCA B-DevOps`  
**Repository:** `https://github.com/Vishwaxs/devops-student-engineering-portal.git` | **Branch:** `feature/lab-7-cicd` (`2221899`)

---

## 1. Execution Summary Matrix

| Component | Target / Command | Outcome | Observed Metrics / Verbatim Result | Evidence Artifact |
|---|---|---|---|---|
| **Local Toolchain** | Windows 11 PowerShell | Verified | Docker `29.4.0`, Git `2.51.0.windows.1`, Node `v22.22.2`, npm `10.9.7`, Java `21.0.11 LTS`, `gh 2.102.0` | `evidence/environment/01_tool_versions_and_git.txt` |
| **App Build & Unit Tests** | `npm run build` & `npm test` | **PASS** (`5/5`) | `dist/build-info.json` emitted; `tests 5`, `pass 5`, `fail 0` (`node --test tests/app.test.js`) | `evidence/environment/02_local_build_and_tests.txt` |
| **Jenkins Controller** | `jenkins.war` (`2.580.3`, `:8085`) | Running | Native Java 21 controller on `D:\jenkins-lab7`; 92 suggested plugins + Pipeline Graph View installed | `evidence/jenkins/01_jenkins_dashboard.png` |
| **Jenkins Pipeline `#1`** | `lab7-cicd-pipeline` (`Jenkinsfile`) | **SUCCESS** (`28s`) | All 7 stages green (`Checkout`, `Install Dependencies`, `Build`, `Test`, `Docker Package`, `Deploy`, `Verify Deployment`); `build-info.json` (`208 B`) archived | `evidence/jenkins/jenkins_build_1_console.txt`, `03_pipeline_stages_overview.png` |
| **GitHub Actions CI (`build-and-test`)** | `ubuntu-latest` (`Run #2`) | **SUCCESS** (`24s`) | Node `22`, `npm ci`, build artifact `lab7-build-info` (`329 B`), `5/5` tests green | `evidence/github-actions/04_workflow_run_graph.png`, `05_job_build_test_logs.png` |
| **GHCR Publish (`package-and-push`)** | `ubuntu-latest` (`Run #2`) | **SUCCESS** (`41s`) | Built `node:20-alpine` image (`199MB`); pushed `ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899` & `:latest` (Public) | `evidence/github-actions/07_ghcr_package_published.png` |
| **GitHub Actions CD (`deploy-and-verify`)** | Self-hosted `vishwas-win11-lab7` | **SUCCESS** (`43s`) | `docker/login-action@v3` + pull `sha-2221899` -> container `lab7-portal-gh` (`Up (healthy)` on `:8096`) | `evidence/github-actions/02_self_hosted_runner_online.png`, `08_job_deploy_verify_logs.png` |
| **Live App `:8095` (Jenkins)** | `http://localhost:8095` | **UP (Healthy)** | Blue UI, `/healthz` `status: UP`, `deploySource: Jenkins`, `buildNumber: 1`, `host: fdd7561931c3` | `evidence/browser/01_jenkins_deployed_app_8095.png`, `02_endpoint_verification_logs.txt` |
| **Live App `:8096` (GH Actions)** | `http://localhost:8096` | **UP (Healthy)** | Emerald UI, `/healthz` `status: UP`, `deploySource: GitHub Actions`, `buildNumber: 2`, `host: e50b0e1d0bd0` | `evidence/browser/03_github_actions_deployed_app_8096.png`, `02_endpoint_verification_logs.txt` |

---

## 2. Key Verbatim Verification Outputs

### A. Docker Images & Running Containers (`evidence/deployment/01_docker_images_and_containers.txt`)
```text
=== DOCKER IMAGES (Lab 7 - Local + GHCR) ===
REPOSITORY         TAG              IMAGE ID       CREATED        SIZE
lab7-cicd-portal   jenkins-1        9d8f34219557   10 hours ago   199MB
lab7-cicd-portal   jenkins-latest   9d8f34219557   10 hours ago   199MB

REPOSITORY                          TAG           IMAGE ID       CREATED        SIZE
ghcr.io/vishwaxs/lab7-cicd-portal   sha-2221899   e5688acc7174   10 hours ago   199MB
ghcr.io/vishwaxs/lab7-cicd-portal   latest        efaedaed88ea   12 hours ago   199MB

=== RUNNING LAB 7 CONTAINERS ===
NAMES                 IMAGE                                           STATUS                 PORTS
lab7-portal-jenkins   lab7-cicd-portal:jenkins-1                      Up 6 hours (healthy)   0.0.0.0:8095->8080/tcp, [::]:8095->8080/tcp
lab7-portal-gh        ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899   Up 6 hours (healthy)   0.0.0.0:8096->8080/tcp, [::]:8096->8080/tcp
```

### B. Jenkins Build `#1` Tail (`evidence/jenkins/jenkins_build_1_console.txt`)
```text
[2026-12-02T21:18:52.988Z] D:\jenkins-lab7\home\workspace\lab7-cicd-pipeline>docker run -d --name lab7-portal-jenkins --restart unless-stopped -p 8095:8080 -e ENVIRONMENT=jenkins-docker lab7-cicd-portal:jenkins-1 
[2026-12-02T21:18:53.866Z] Verifying deployment at http://127.0.0.1:8095 (expected source: Jenkins)...
[2026-12-02T21:18:54.131Z] Health endpoint: {"status":"UP","check":"liveness","deploySource":"Jenkins","buildNumber":"1","version":"1.0.0","timestamp":"2026-12-02T21:18:53.819Z"}
[2026-12-02T21:18:54.132Z] Info endpoint: {"app":"MCA DevOps Lab 7 - CI/CD Portal","version":"1.0.0","deploySource":"Jenkins","buildNumber":"1","gitCommit":"2221899","environment":"jenkins-docker","host":"fdd7561931c3","uptimeSeconds":0,"requestsServed":1,"nodeVersion":"v20.20.2","memoryUsageMB":59}
[2026-12-02T21:18:54.132Z] Deployment verified successfully.
Finished: SUCCESS
```

### C. Troubleshooting Observed & Resolved Honestly
1. **GitHub Actions Run `#1` (`ecbb0ed`) Failure -> Fixed in Run `#2` (`2221899`):**  
   Run `#1` passed cloud CI (`build-and-test`, `package-and-push`) but failed in `deploy-and-verify` (`Log in to GitHub Container Registry`) with `Get "https://ghcr.io/v2/": denied: denied` because raw PowerShell 5.1 stdin piping appended `\r\n`, and workflow initially referenced missing `pwsh`. Updating to `shell: powershell` + `docker/login-action@v3` + explicit `permissions: packages: read` fixed Run `#2` cleanly (`2m 1s`, all 3 jobs green).
2. **Containerized Jenkins Disk I/O Constraint -> Native Java 21 Controller:**  
   Extracting `jenkins/jenkins:lts-jdk21` failed on low free `C:` disk space (`input/output error`). Running official `jenkins.war` (`2.580.3`) natively on Java `21.0.11 LTS` on `D:\jenkins-lab7` resolved the issue cleanly with zero impact on application containerization.
