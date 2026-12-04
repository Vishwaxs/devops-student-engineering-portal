param(
    [string]$Namespace = "cia3-devops"
)

$ErrorActionPreference = "Stop"
$env:PATH = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")

Write-Host "=== 1. Kubernetes Cluster & Resource Verification ===" -ForegroundColor Cyan
kubectl get nodes -o wide
kubectl get namespaces
kubectl get all,configmap,secret,cronjob,job -n $Namespace
kubectl get endpoints -n $Namespace

Write-Host "`n=== 2. Helm Release Status ===" -ForegroundColor Cyan
helm list -n $Namespace
helm status cia3-portal -n $Namespace

Write-Host "`n=== 3. Starting Temporary Port-Forwards for HTTP & Observability Checks ===" -ForegroundColor Cyan
$pfPortal = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-portal-svc","28180:80" -PassThru -WindowStyle Hidden
$pfProm   = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-prometheus-svc","29190:9090" -PassThru -WindowStyle Hidden
$pfAm     = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-alertmanager-svc","29193:9093" -PassThru -WindowStyle Hidden
$pfWh     = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-webhook-svc","29199:9099" -PassThru -WindowStyle Hidden
$pfGraf   = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-grafana-svc","23130:3000" -PassThru -WindowStyle Hidden

try {
    Start-Sleep -Seconds 4
    Write-Host "`n--- Portal Endpoints ---"
    Write-Host "GET /healthz: $((Invoke-RestMethod 'http://127.0.0.1:28180/healthz') | ConvertTo-Json -Compress)"
    Write-Host "GET /ready:   $((Invoke-RestMethod 'http://127.0.0.1:28180/ready') | ConvertTo-Json -Compress)"
    Write-Host "GET /version: $((Invoke-RestMethod 'http://127.0.0.1:28180/version') | ConvertTo-Json -Compress)"
    Write-Host "GET /config:  $((Invoke-RestMethod 'http://127.0.0.1:28180/config') | ConvertTo-Json -Compress)"
    Write-Host "GET /secret-status: $((Invoke-RestMethod 'http://127.0.0.1:28180/secret-status') | ConvertTo-Json -Compress)"
    $metricsSample = ((Invoke-WebRequest 'http://127.0.0.1:28180/metrics' -UseBasicParsing).Content -split "`n" | Where-Object { $_ -match "^(app_http_requests_total|app_http_errors_total|process_resident_memory_bytes)" } | Select-Object -First 6)
    $metricsSample | ForEach-Object { Write-Host $_ }

    Write-Host "`n--- Prometheus Targets & Rules ---"
    (Invoke-RestMethod 'http://127.0.0.1:29190/api/v1/targets').data.activeTargets | ForEach-Object {
        Write-Host ("Target job={0} instance={1} pod={2} health={3}" -f $_.labels.job, $_.labels.instance, $_.labels.pod, $_.health)
    }
    (Invoke-RestMethod 'http://127.0.0.1:29190/api/v1/rules').data.groups | ForEach-Object {
        foreach ($r in $_.rules) { Write-Host ("Rule name={0} state={1} health={2}" -f $r.name, $r.state, $r.health) }
    }

    Write-Host "`n--- Alertmanager & Webhook Receiver ---"
    $am = Invoke-RestMethod 'http://127.0.0.1:29193/api/v2/status'
    $wh = Invoke-RestMethod 'http://127.0.0.1:29199/healthz'
    Write-Host "Alertmanager version=$($am.versionInfo.version) uptime=$($am.uptime)"
    Write-Host "Webhook receiver: $($wh | ConvertTo-Json -Compress)"

    Write-Host "`n--- Grafana Datasource & Dashboard ---"
    $gf = Invoke-RestMethod 'http://127.0.0.1:23130/api/health'
    $ds = Invoke-RestMethod 'http://127.0.0.1:23130/api/datasources'
    $dash = Invoke-RestMethod 'http://127.0.0.1:23130/api/dashboards/uid/cia3-app-obs'
    Write-Host "Grafana health=$($gf.database) version=$($gf.version)"
    Write-Host "Datasource=$($ds[0].name):$($ds[0].type) -> $($ds[0].url)"
    Write-Host "Dashboard=$($dash.dashboard.title) (panels=$($dash.dashboard.panels.Count))"
} finally {
    foreach ($p in @($pfPortal, $pfProm, $pfAm, $pfWh, $pfGraf)) {
        if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }
    }
}

