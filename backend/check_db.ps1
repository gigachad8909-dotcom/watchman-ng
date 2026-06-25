Write-Host "Checking database connection..."
$env:PGPASSWORD = "watchman2024"
$query = "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'hotels' ORDER BY ordinal_position;"
$result = & "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h localhost -U watchman_user -d watchman_db -c $query 2>&1
Write-Host $result
