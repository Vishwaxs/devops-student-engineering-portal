param(
    [string]$Namespace = "cia3-devops",
    [string]$ImageTag = "local-1.0.0",
    [string]$AppVersion = "1.0.0",
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$env:PATH = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
$projectRoot = Split-Path -Parent $PSScriptRoot
$repoRoot = Split-Path -Parent $projectRoot
$fullImage = "ghcr.io/vishwaxs/cia3-student-portal:$ImageTag"
$latestImage = "ghcr.io/vishwaxs/cia3-student-portal:latest"

if (-not $SkipBuild) {
    $gitSha = (git -C $repoRoot rev-parse --short HEAD).Trim()
    Write-Host "=== 1. Building multi-stage Docker image $fullImage (commit=$gitSha) ===" -ForegroundColor Cyan
    docker build `
        -t $fullImage `
        -t $latestImage `
        -f "$projectRoot\docker\Dockerfile" `
        --build-arg "APP_VERSION=$AppVersion" `
        --build-arg "DEPLOY_SOURCE=Local Helm/K8s" `
        --build-arg "GIT_COMMIT=$gitSha" `
        "$projectRoot\app"
    if ($LASTEXITCODE -ne 0) { throw "Docker build failed" }
}

Write-Host "`n=== 2. Importing app image into Kind Kubernetes containerd ===" -ForegroundColor Cyan
cmd /c "docker save $fullImage | docker exec -i desktop-control-plane ctr -n k8s.io images import -"
if ($LASTEXITCODE -ne 0) { throw "Kind image import failed for $fullImage" }
cmd /c "docker save $latestImage | docker exec -i desktop-control-plane ctr -n k8s.io images import -"
if ($LASTEXITCODE -ne 0) { throw "Kind image import failed for $latestImage" }

Write-Host "`n=== 3. Applying Namespace, Secret & Monitoring Stack ===" -ForegroundColor Cyan
kubectl create namespace $Namespace --dry-run=client -o yaml | kubectl apply -f -
kubectl create secret generic cia3-app-secrets -n $Namespace `
    --from-literal=APP_ADMIN_USER="cia3-admin" `
    --from-literal=APP_API_TOKEN="cia3-k8s-runtime-demo-token" `
    --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -k "$projectRoot\monitoring"
kubectl set image deployment/cia3-webhook-receiver "webhook-receiver=$fullImage" -n $Namespace

Write-Host "`n=== 4. Installing / Upgrading Helm Chart cia3-portal ===" -ForegroundColor Cyan
helm upgrade --install cia3-portal "$projectRoot\helm\cia3-portal" `
    -n $Namespace --create-namespace `
    --set "image.tag=$ImageTag" `
    --wait --timeout 180s

foreach ($dep in @("cia3-portal", "cia3-prometheus", "cia3-alertmanager", "cia3-webhook-receiver", "cia3-grafana")) {
    kubectl rollout status "deployment/$dep" -n $Namespace --timeout=120s
}

Write-Host "`nDeployment complete in namespace $Namespace." -ForegroundColor Green

