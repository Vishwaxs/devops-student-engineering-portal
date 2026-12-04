param(
    [string]$Namespace = "cia3-devops",
    [int]$WorkRequests = 12,
    [int]$ErrorRequests = 55,
    [int]$ErrorDelayMs = 300
)

$ErrorActionPreference = "Stop"

$pfPortal = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-portal-svc","28180:80" -PassThru -WindowStyle Hidden
$pfProm   = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-prometheus-svc","29190:9090" -PassThru -WindowStyle Hidden
$pfAm     = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-alertmanager-svc","29193:9093" -PassThru -WindowStyle Hidden
$pfWh     = Start-Process kubectl -ArgumentList "port-forward","-n",$Namespace,"svc/cia3-webhook-svc","29199:9099" -PassThru -WindowStyle Hidden

try {
    Start-Sleep -Seconds 4

    Write-Host "=== TEST A: Baseline & Normal Load ($WorkRequests requests) ===" -ForegroundColor Cyan
    1..$WorkRequests | ForEach-Object {
        Invoke-RestMethod "http://127.0.0.1:28180/" -TimeoutSec 4 | Out-Null
        Invoke-RestMethod "http://127.0.0.1:28180/work?delayMs=$((Get-Random -Minimum 20 -Maximum 100))" -TimeoutSec 4 | Out-Null
    }
    $upBefore = (Invoke-RestMethod "http://127.0.0.1:29190/api/v1/query?query=up{job='cia3-portal-service'}").data.result[0].value[1]
    $podsBefore = (Invoke-RestMethod "http://127.0.0.1:29190/api/v1/query?query=count(up{job='cia3-portal-pods'}==1)").data.result[0].value[1]
    Write-Host "Baseline: up=$upBefore readyPods=$podsBefore at $(Get-Date -Format o)"

    Write-Host "`n=== TEST B1: Controlled HTTP 500 Burst ($ErrorRequests errors -> HighErrorRate) ===" -ForegroundColor Yellow
    1..$ErrorRequests | ForEach-Object {
        try { Invoke-WebRequest "http://127.0.0.1:28180/simulate-error" -UseBasicParsing -TimeoutSec 3 | Out-Null } catch {}
        if ($ErrorDelayMs -gt 0) { Start-Sleep -Milliseconds $ErrorDelayMs }
    }
    $highErrFired = $false
    for ($i = 1; $i -le 12; $i++) {
        $amAlerts = @(Invoke-RestMethod "http://127.0.0.1:29193/api/v2/alerts?active=true").Where({ $_.labels.alertname -eq "HighErrorRate" })
        if ($amAlerts.Count -gt 0) {
            $highErrFired = $true
            Write-Host "HighErrorRate FIRING in Alertmanager after $($i * 3)s at $(Get-Date -Format o)"
            break
        }
        Start-Sleep -Seconds 3
    }
    if (-not $highErrFired) { Write-Host "Note: HighErrorRate pending/not yet active within 36s window." -ForegroundColor DarkYellow }

    Write-Host "`n=== TEST B2: Controlled Kubernetes Outage (Scale cia3-portal -> 0 replicas) ===" -ForegroundColor Red
    kubectl scale deployment/cia3-portal -n $Namespace --replicas=0
    Write-Host "Scaled deployment/cia3-portal to 0 at $(Get-Date -Format o). Waiting for ApplicationDown FIRING..."

    $downFired = $false
    for ($i = 1; $i -le 18; $i++) {
        Start-Sleep -Seconds 3
        $amDown = @(Invoke-RestMethod "http://127.0.0.1:29193/api/v2/alerts?active=true").Where({ $_.labels.alertname -eq "ApplicationDown" })
        if ($amDown.Count -gt 0) {
            $downFired = $true
            Write-Host "ApplicationDown FIRING in Alertmanager after $($i * 3)s at $(Get-Date -Format o)"
            break
        }
    }
    if (-not $downFired) { throw "ApplicationDown did not fire within 54s" }

    # Allow 6s for Alertmanager group_wait/webhook delivery
    Start-Sleep -Seconds 6
    $whOutage = Invoke-RestMethod "http://127.0.0.1:29199/api/alerts"
    Write-Host "Webhook deliveries during outage: $($whOutage.totalReceived)"

    Write-Host "`n=== TEST C: Recovery (Scale cia3-portal -> 2 replicas) ===" -ForegroundColor Green
    kubectl scale deployment/cia3-portal -n $Namespace --replicas=2
    kubectl rollout status deployment/cia3-portal -n $Namespace --timeout=90s
    Write-Host "Deployment recovered at $(Get-Date -Format o). Waiting for RESOLVED alert & webhook..."

    $resolved = $false
    for ($i = 1; $i -le 30; $i++) {
        Start-Sleep -Seconds 3
        $amActive = @(Invoke-RestMethod "http://127.0.0.1:29193/api/v2/alerts?active=true").Where({ $_.labels.alertname -in @("ApplicationDown", "ReplicasDegraded") })
        $upRes = (Invoke-RestMethod "http://127.0.0.1:29190/api/v1/query?query=up{job='cia3-portal-service'}").data.result[0].value[1]
        if ($amActive.Count -eq 0 -and $upRes -eq "1") {
            $resolved = $true
            Write-Host "Recovered: up=1 & active outage alerts=0 after $($i * 3)s at $(Get-Date -Format o)"
            break
        }
    }
    if (-not $resolved) { throw "Alerts did not resolve within 90s after recovery" }

    for ($i = 1; $i -le 8; $i++) {
        $whFinal = Invoke-RestMethod "http://127.0.0.1:29199/api/alerts"
        $resEntry = @($whFinal.deliveries).Where({ $_.status -eq "resolved" -and $_.commonLabels.alertname -eq "ApplicationDown" }) | Select-Object -First 1
        if ($resEntry) {
            Write-Host "Webhook RESOLVED for ApplicationDown delivered at $($resEntry.receivedAt) (totalReceived=$($whFinal.totalReceived))"
            break
        }
        Start-Sleep -Seconds 3
    }
} finally {
    foreach ($p in @($pfPortal, $pfProm, $pfAm, $pfWh)) {
        if ($p -and -not $p.HasExited) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }
    }
}
