# DevOps Lab Exercise 7 — CI/CD Pipelines Using Jenkins and GitHub Actions

- **University:** Christ (Deemed to be University) — Department of Computer Science
- **Course:** 2026-5 MCA B-DevOps (`MCA513-5`)
- **Faculty:** Cynthia T
- **Student:** Vishwas Vashishtha (Reg. No. `2547255`)
- **Assignment Statement:** *"Create CI/CD pipelines using Jenkins and GitHub Actions or GitLab CI with automated build and deployment stages."* (100 Marks)
- **Git Branch:** `feature/lab-7-cicd` (Commit `2221899`)

---

## 1. Architecture Summary

This Lab 7 deliverable implements **both Jenkins and GitHub Actions** automated CI/CD pipelines building, testing, containerizing, and deploying the **MCA DevOps Lab 7 CI/CD Portal** (`Node.js 22` / `Express 4` app running on `node:20-alpine`):

| Pipeline Engine | Execution Host | Build & Test | Container Packaging & Registry | Automated Deployment | Verification |
|---|---|---|---|---|---|
| **Jenkins LTS (`2.580.3`)** | Native Java 21 controller on Windows 11 (`http://localhost:8085`, `D:\jenkins-lab7`) | `npm ci`, `npm run build` (`dist/build-info.json` archived), `npm test` (5/5 TAP tests) | `docker build` → `lab7-cicd-portal:jenkins-1` & `jenkins-latest` | `docker run -d --name lab7-portal-jenkins -p 8095:8080` (`ENVIRONMENT=jenkins-docker`) | `scripts/verify_deployment.ps1` against `http://127.0.0.1:8095` (`/healthz`, `/api/info`) |
| **GitHub Actions** | Cloud `ubuntu-latest` CI + Self-hosted Windows CD runner (`vishwas-win11-lab7`) | `actions/setup-node@v4`, `npm ci`, `npm run build` (artifact uploaded), `npm test` (5/5 pass) | `docker/build-push-action@v6` → pushes `ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899` & `:latest` | `docker pull` from GHCR → `docker run -d --name lab7-portal-gh -p 8096:8080` (`ENVIRONMENT=github-actions-cd`) | PowerShell health loop + `/api/info` assertion (`deploySource == "GitHub Actions"`) + Job Step Summary |

The web portal adapts its visual theme dynamically based on `DEPLOY_SOURCE`: **Royal Blue (`#2563eb`)** on `http://localhost:8095` for Jenkins deployments and **Emerald Green (`#059669`)** on `http://localhost:8096` for GitHub Actions deployments.

---

## 2. Folder Structure

```text
lab7/
├── .gitignore
└── Lab-7-CICD-Final-Submission/
    ├── README.md
    ├── LAB7_CICD_IMPLEMENTATION_REPORT.docx
    ├── LAB7_CICD_IMPLEMENTATION_REPORT.pdf
    ├── EXECUTION_AND_VERIFICATION_REPORT.md
    ├── FINAL_SUBMISSION_CHECKLIST.md
    ├── JENKINS_EXECUTION_GUIDE.md
    ├── GITHUB_ACTIONS_EXECUTION_GUIDE.md
    ├── LIVE_DEMONSTRATION_GUIDE.md
    ├── QUICK_COMMAND_REFERENCE.md
    ├── VIVA_QUESTIONS.md
    ├── .github/workflows/
    │   └── cicd.yml                    # Synced copy of repo root .github/workflows/lab7-cicd.yml
    ├── application/
    │   ├── .dockerignore
    │   ├── package.json                # scripts: start, build, test
    │   ├── package-lock.json
    │   ├── scripts/build.js            # Syntax check + dist/build-info.json emitter
    │   ├── src/
    │   │   ├── server.js               # Express server (/, /healthz, /ready, /version, /api/info)
    │   │   └── public/style.css        # Responsive dark-mode card styles
    │   └── tests/app.test.js           # 5 automated HTTP tests using node:test + assert/strict
    ├── docker/
    │   ├── .dockerignore
    │   └── Dockerfile                  # Multi-stage node:20-alpine, non-root USER node, HEALTHCHECK
    ├── jenkins/
    │   └── Jenkinsfile                 # 7-stage Declarative Pipeline (Checkout..Verify Deployment)
    ├── scripts/
    │   ├── verify_deployment.ps1       # Windows PowerShell post-deploy probe script
    │   └── verify_deployment.sh        # Bash equivalent for Linux hosts
    └── evidence/
        ├── SCREENSHOT_REGISTER.md
        ├── browser/                    # 4 screenshots (:8095 & :8096 UI + /api/info)
        ├── deployment/                 # Docker image/container inventory + HTTP probe logs
        ├── environment/                # Tool versions + local npm build/test output
        ├── github-actions/             # 8 screenshots (YAML, runner, Actions runs, DAG, GHCR, logs)
        └── jenkins/                    # 9 screenshots + full Build #1 console log & build-info.json
```

---

## 3. Quick Links to Guides & Deliverables

1. **Primary Academic Report:** `LAB7_CICD_IMPLEMENTATION_REPORT.pdf` & `LAB7_CICD_IMPLEMENTATION_REPORT.docx`
2. **Execution Verification & Empirical Logs:** [EXECUTION_AND_VERIFICATION_REPORT.md](./EXECUTION_AND_VERIFICATION_REPORT.md)
3. **Jenkins Execution Guide:** [JENKINS_EXECUTION_GUIDE.md](./JENKINS_EXECUTION_GUIDE.md)
4. **GitHub Actions Execution Guide:** [GITHUB_ACTIONS_EXECUTION_GUIDE.md](./GITHUB_ACTIONS_EXECUTION_GUIDE.md)
5. **Live Demo Script (Faculty Walkthrough):** [LIVE_DEMONSTRATION_GUIDE.md](./LIVE_DEMONSTRATION_GUIDE.md)
6. **Quick Command Reference:** [QUICK_COMMAND_REFERENCE.md](./QUICK_COMMAND_REFERENCE.md)
7. **Viva Preparation (40 Q&A):** [VIVA_QUESTIONS.md](./VIVA_QUESTIONS.md)
8. **Checklist & Scope Note:** [FINAL_SUBMISSION_CHECKLIST.md](./FINAL_SUBMISSION_CHECKLIST.md)
9. **Screenshot & Log Inventory:** [evidence/SCREENSHOT_REGISTER.md](./evidence/SCREENSHOT_REGISTER.md)
