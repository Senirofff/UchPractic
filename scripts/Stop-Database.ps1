param([string]$PostgresBin = $env:PG_BIN)
$ErrorActionPreference = 'Stop'
if (!$PostgresBin) { $PostgresBin = 'C:\Program Files\PostgreSQL\18\bin' }
$cluster = Join-Path (Split-Path $PSScriptRoot -Parent) '.runtime\postgres'
if (Test-Path -LiteralPath (Join-Path $cluster 'PG_VERSION')) {
    & (Join-Path $PostgresBin 'pg_ctl.exe') -D $cluster -m fast -w stop
    if ($LASTEXITCODE -ne 0) { throw 'Не удалось остановить локальную базу.' }
}
