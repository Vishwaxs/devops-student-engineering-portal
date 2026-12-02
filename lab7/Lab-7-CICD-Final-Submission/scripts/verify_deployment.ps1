param(
    [string]$BaseUrl = "http://127.0.0.1:8096",
    [string]$ExpectedSource = "GitHub Actions"
)

$ErrorActionPreference = "Stop"
Write-Host "Verifying deployment at $BaseUrl (expected source: $ExpectedSource)..."

$healthy = $false
for ($i = 1; $i -le 15; $i++) {
    try {
        $health = Invoke-RestMethod -Uri "$BaseUrl/healthz" -TimeoutSec 3
        if ($health.status -eq "UP") {
            $healthy = $true
            Write-Host "Health endpoint: $($health | ConvertTo-Json -Compress)"
            break
        }
    } catch {
        Write-Host "Attempt $i/15: waiting for service..."
        Start-Sleep -Seconds 2
    }
}

if (-not $healthy) {
    throw "Health check failed at $BaseUrl/healthz"
}

$info = Invoke-RestMethod -Uri "$BaseUrl/api/info" -TimeoutSec 5
Write-Host "Info endpoint: $($info | ConvertTo-Json -Compress)"
if ($info.deploySource -ne $ExpectedSource) {
    throw "Expected deploySource='$ExpectedSource', got '$($info.deploySource)'"
}

Write-Host "Deployment verified successfully."

