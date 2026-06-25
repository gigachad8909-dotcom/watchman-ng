Write-Host "Testing different incident column names..."

# Test 1: incidentType (camelCase)
Write-Host "`n1. Testing 'incidentType' (camelCase)..."
try {
    $result = Invoke-RestMethod -Uri "http://localhost:4000/api/incidents?limit=1"
    $firstInc = $result[0]
    Write-Host "Success! Sample incident:"
    $firstInc | Format-List | Out-String
} catch {
    Write-Host "Failed: $_"
}
