$ErrorActionPreference = 'Stop'
foreach ($name in @('frontend','backend')) {
    $pidPath = Join-Path $PSScriptRoot ".runtime\$name.pid"
    if (!(Test-Path -LiteralPath $pidPath)) { continue }
    $processId = [int](Get-Content -LiteralPath $pidPath)
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$processId" -ErrorAction SilentlyContinue
    if ($process -and $process.CommandLine -and $process.CommandLine.Contains($PSScriptRoot) -and $process.CommandLine -like "*Start-$name.ps1*") {
        & taskkill.exe /PID $processId /T /F
    }
    Remove-Item -LiteralPath $pidPath
}
& (Join-Path $PSScriptRoot 'scripts\Stop-Database.ps1')
