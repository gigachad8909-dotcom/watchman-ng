Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep 2
Write-Host "All node processes stopped"

cd C:\watchman\backend
Start-Process node -ArgumentList "dist/index.js" -RedirectStandardOutput "output.log" -RedirectStandardError "error.log" -WindowStyle Hidden
Start-Sleep 6
Write-Host "Backend started"

Write-Host "`nTesting Personnel API..."
try {
    $test = Invoke-RestMethod -Uri "http://localhost:4000/api/personnel"
    Write-Host "SUCCESS: $($test.total_personnel) personnel, $($test.clusters.Count) clusters"
} catch {
    Write-Host "FAILED: $_"
}

Write-Host "`nTesting Hotels API..."
$uri = "http://localhost:4000/api/hotels/threat-analysis?lat=6.5&lng=3.4&radius=5000"
try {
    $hotels = Invoke-RestMethod -Uri $uri -TimeoutSec 25
    Write-Host "SUCCESS: $($hotels.Count) hotels found"
    if ($hotels.Count -gt 0) {
        Write-Host "First: $($hotels[0].name) - Threat: $($hotels[0].threat_level)"
    }
} catch {
    Write-Host "FAILED: $_"
    Write-Host "`nError log:"
    Get-Content C:\watchman\backend\error.log -Tail 15 -ErrorAction SilentlyContinue
}
