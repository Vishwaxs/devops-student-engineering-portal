# Lab 7 Quick Command Reference

All commands verified on Windows 11 PowerShell (`v5.1`), Node.js `v22.22.2`, Docker `29.4.0`, and Java `21.0.11 LTS`.

---

## 1. Local Application Build & Test

```powershell
cd lab7\Lab-7-CICD-Final-Submission\application
npm ci --no-audit --no-fund
npm run build
Get-Content dist\build-info.json
npm test
npm start
```

---

## 2. Docker Packaging & Manual Container Inspection

```powershell
cd c:\Users\vishw\Downloads\devops-student-engineering-portal

docker build -f lab7/Lab-7-CICD-Final-Submission/docker/Dockerfile `
  --build-arg APP_VERSION=1.0.0 `
  --build-arg "DEPLOY_SOURCE=Jenkins" `
  --build-arg BUILD_NUMBER=1 `
  --build-arg GIT_COMMIT=2221899 `
  -t lab7-cicd-portal:jenkins-1 `
  lab7/Lab-7-CICD-Final-Submission/application

docker images "lab7-cicd-portal"
docker images "ghcr.io/vishwaxs/lab7-cicd-portal"
docker ps --filter "name=lab7-portal"
docker logs lab7-portal-jenkins --tail 30
docker logs lab7-portal-gh --tail 30
```

---

## 3. Jenkins Controller & GitHub Runner Startup

```powershell
# Start local Jenkins controller on port 8085
$env:JENKINS_HOME = "D:\jenkins-lab7\home"
java "-DJENKINS_HOME=D:\jenkins-lab7\home" -jar "D:\jenkins-lab7\jenkins.war" --httpPort=8085

# Start GitHub Actions Windows self-hosted runner
cd D:\actions-runner-lab7
.\run.cmd
```

---

## 4. Deployment Verification Probes (`:8095` & `:8096`)

```powershell
# Jenkins deployment (port 8095)
.\lab7\Lab-7-CICD-Final-Submission\scripts\verify_deployment.ps1 -BaseUrl "http://127.0.0.1:8095" -ExpectedSource "Jenkins"
Invoke-RestMethod http://127.0.0.1:8095/healthz
Invoke-RestMethod http://127.0.0.1:8095/ready
Invoke-RestMethod http://127.0.0.1:8095/version
Invoke-RestMethod http://127.0.0.1:8095/api/info

# GitHub Actions deployment (port 8096)
.\lab7\Lab-7-CICD-Final-Submission\scripts\verify_deployment.ps1 -BaseUrl "http://127.0.0.1:8096" -ExpectedSource "GitHub Actions"
Invoke-RestMethod http://127.0.0.1:8096/healthz
Invoke-RestMethod http://127.0.0.1:8096/ready
Invoke-RestMethod http://127.0.0.1:8096/version
Invoke-RestMethod http://127.0.0.1:8096/api/info
```

---

## 5. Git Branch & Workflow Sync Check

```powershell
git branch -a
git log -n 3 --oneline
git status --short
python -c "import yaml; print(list(yaml.safe_load(open('.github/workflows/lab7-cicd.yml'))['jobs'].keys()))"
```
