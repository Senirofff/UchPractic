param([switch]$SkipBuild)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'scripts\Start-Database.ps1')
$runtime = Join-Path $PSScriptRoot '.runtime'
foreach ($component in @(@{Name='backend'; Port=8080; Script='Start-Backend.ps1'}, @{Name='frontend'; Port=5173; Script='Start-Frontend.ps1'})) {
    $connection = [Net.Sockets.TcpClient]::new()
    try { $connection.Connect('127.0.0.1', $component.Port); $listening = $true }
    catch { $listening = $false }
    finally { $connection.Dispose() }
    if ($listening) { Write-Host "$($component.Name): port $($component.Port) is already in use; no second process was started."; continue }
    $scriptPath = Join-Path $PSScriptRoot "scripts\$($component.Script)"
    $launchArguments = @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"'+$scriptPath+'"'))
    if ($SkipBuild -and $component.Name -eq 'backend') { $launchArguments += '-SkipBuild' }
    $process = Start-Process powershell.exe -WindowStyle Hidden -WorkingDirectory $PSScriptRoot -PassThru -ArgumentList $launchArguments -RedirectStandardOutput (Join-Path $runtime "$($component.Name).log") -RedirectStandardError (Join-Path $runtime "$($component.Name)-error.log")
    $process.Id | Set-Content (Join-Path $runtime "$($component.Name).pid")
    Write-Host "$($component.Name) is starting. Logs: .runtime/$($component.Name).log"
}
Write-Host 'Waiting for Spring and Vite (the first build can take several minutes)...'
$deadline = [DateTime]::UtcNow.AddMinutes(5)
$ready = $false
while ([DateTime]::UtcNow -lt $deadline) {
    try {
        $catalog = Invoke-RestMethod 'http://127.0.0.1:8080/api/services' -TimeoutSec 2
        $page = Invoke-WebRequest 'http://127.0.0.1:5173' -UseBasicParsing -TimeoutSec 2
        if ($catalog -is [array] -and $page.StatusCode -eq 200) { $ready = $true; break }
    } catch { Start-Sleep -Seconds 2 }
}
if (!$ready) { throw 'Startup did not finish in 5 minutes. Check .runtime/backend.log and *-error.log.' }
Write-Host 'Neko Plush is ready: http://localhost:5173'
