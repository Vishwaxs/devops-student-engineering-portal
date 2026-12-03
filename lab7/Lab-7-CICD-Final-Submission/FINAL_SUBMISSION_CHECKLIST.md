# Lab Exercise 7 — Proposed Technical Completion Checklist

> **Important Scope & Rubric Notice:**  
> The official Google Classroom assignment states only: *"Create CI/CD pipelines using Jenkins and GitHub Actions or GitLab CI with automated build and deployment stages"* (`2026-5 MCA B-DevOps`, `100` Marks, Faculty: `Cynthia T`) with **no itemized university rubric attached**.  
> Therefore, the checklist below is a **self-proposed technical completion audit checklist** created strictly to verify completeness — **not an official university marking scheme**.

| ID | Proposed Technical Criterion | Status | Actual Verification / Evidence |
|---|---|---|---|
| **C1** | Working sample web application with automated build & test scripts (`application/`) | **DONE** | Express app (`src/server.js`), build provenance script (`scripts/build.js` -> `dist/build-info.json`), `5/5` TAP tests passing (`tests/app.test.js`) |
| **C2** | Production multi-stage Dockerfile (`docker/Dockerfile`) with non-root user & health check | **DONE** | Two-stage `node:20-alpine` build (`199MB`), `USER node`, `HEALTHCHECK` polling `/healthz` |
| **C3** | Declarative Jenkins pipeline (`jenkins/Jenkinsfile`) with SCM checkout, build, test, package, deploy, & verify | **DONE** | Executed via local Jenkins LTS `2.580.3` (`lab7-cicd-pipeline` Build `#1`), all stages `SUCCESS` in `28s`, `build-info.json` archived |
| **C4** | Jenkins-deployed live application accessible and healthy (`http://localhost:8095`) | **DONE** | `lab7-portal-jenkins` running `Up (healthy)` on `:8095`; verified Blue UI, `/healthz` (`UP`), `/api/info` (`deploySource: Jenkins`) |
| **C5** | GitHub Actions workflow (`.github/workflows/lab7-cicd.yml` & `.github/workflows/cicd.yml`) pushed on Git branch | **DONE** | Committed on `feature/lab-7-cicd` (`2221899`) with byte-for-byte synced copies (`SHA256` match) |
| **C6** | GitHub Actions automated cloud build/test + GHCR container publishing | **DONE** | Run `#2` (`46970031830`) passed `build-and-test` (`24s`) and pushed `ghcr.io/vishwaxs/lab7-cicd-portal:sha-2221899` + `:latest` (`41s`) |
| **C7** | Automated GitHub Actions deployment stage via self-hosted Windows runner (`vishwas-win11-lab7`) | **DONE** | Job `deploy-and-verify` (`43s`) pulled GHCR image, deployed `lab7-portal-gh` (`:8096`), verified `/healthz` + `/api/info` |
| **C8** | GitHub Actions-deployed live application accessible and healthy (`http://localhost:8096`) | **DONE** | `lab7-portal-gh` running `Up (healthy)` on `:8096`; verified Emerald UI, `/healthz` (`UP`), `/api/info` (`deploySource: GitHub Actions`) |
| **C9** | Genuine visual screenshots, verbatim execution logs, and honest screenshot register | **DONE** | 21 verified Chrome PNGs + 6 verbatim `.txt`/`.json` execution logs cataloged in `evidence/SCREENSHOT_REGISTER.md` |
| **C10** | Reproducibility documentation, viva preparation, academic DOCX + PDF report, and clean ZIP package | **DONE** | Complete guide suite, `40` Viva Q&As, matching Word/PDF reports (`LAB7_CICD_IMPLEMENTATION_REPORT.*`), zero leaked secrets, clean ZIP |

---

## Notes on Honest Gaps & Scope Control
- Interactive Win32 desktop terminal window capture was blocked by the OS execution sandbox desktop boundary; all terminal verification outputs (`01_tool_versions_and_git.txt`, `02_local_build_and_tests.txt`, `01_docker_images_and_containers.txt`, `02_endpoint_verification_logs.txt`) are recorded as genuine verbatim stdout logs alongside Jenkins and GitHub Actions browser console screenshots.
- In `evidence/github-actions/05_job_build_test_logs.png` and `06_job_ghcr_push_logs.png`, GitHub Actions UI step headers and green statuses appear above the fold while detailed step log lines sit below the browser viewport; full build/test execution output is documented cleanly in `evidence/environment/02_local_build_and_tests.txt` and `evidence/jenkins/jenkins_build_1_console.txt`.
- Earlier `Lab-5/`, `Lab-6/`, `CIA-3/`, and `main` branch remain completely untouched.
