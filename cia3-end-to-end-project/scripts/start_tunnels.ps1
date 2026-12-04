param(
    [string]$Namespace = "cia3-devops"
)

$ErrorActionPreference = "Stop"

Write-Host "Starting persistent local port-forwards for CIA-3 browser links..." -ForegroundColor Cyan
Write-Host "  Portal App:       http://127.0.0.1:8180" -ForegroundColor Green
Write-Host "  Prometheus:       http://127.0.0.1:9190" -ForegroundColor Green
Write-Host "  Alertmanager:     http://127.0.0.1:9193" -ForegroundColor Green
Write-Host "  Webhook Receiver: http://127.0.0.1:9199" -ForegroundColor Green
Write-Host "  Grafana:          http://127.0.0.1:3130/d/cia3-app-obs?refresh=5s" -ForegroundColor Green
Write-Host "`nPress Ctrl+C to stop all port-forwards." -ForegroundColor Yellow

$procs = @(
    (Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-portal-svc","8180:80" -PassThru -WindowStyle Hidden),
    (Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-prometheus-svc","9190:9090" -PassThru -WindowStyle Hidden),
    (Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-alertmanager-svc","9193:9093" -PassThru -WindowStyle Hidden),
    (Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-webhook-svc","9199:9099" -PassThru -WindowStyle Hidden),
    (Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-grafana-svc","3130:3000" -PassThru -WindowStyle Hidden)
)

try {
    Start-Sleep -Seconds 3
    Write-Host "All 5 tunnels active. Keep this window open while browsing." -ForegroundColor Cyan
    while ($true) {
        Start-Sleep -Seconds 5
    }
} finally {
    foreach ($p in $procs) {
        if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }
    }
    Write-Host "Stopped all port-forwards." -ForegroundColor Yellow
}

