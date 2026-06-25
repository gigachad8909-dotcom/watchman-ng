$content = Get-Content index.ts -Raw 
$content = $content -replace \"import emergencyRoutes from './routes/emergency';\", \"import emergencyRoutes from './routes/emergency';`nimport personnelRoutes from './routes/personnelRoutes';\" 
$content = $content -replace \"app.use\('/api/emergency', emergencyRoutes\);\", \"app.use('/api/emergency', emergencyRoutes);`napp.use('/api/personnel', personnelRoutes);\" 
$content | Set-Content index.ts 
