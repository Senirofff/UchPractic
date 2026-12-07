param([string]$PostgresBin = $env:PG_BIN)
$ErrorActionPreference = 'Stop'
if (!$PostgresBin) { $PostgresBin = 'C:\Program Files\PostgreSQL\18\bin' }
if (!(Test-Path -LiteralPath (Join-Path $PostgresBin 'pg_ctl.exe'))) { throw 'PostgreSQL не найден. Укажите путь к bin через -PostgresBin или PG_BIN.' }
$projectRoot = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $projectRoot '.runtime'
$cluster = Join-Path $runtime 'postgres'
New-Item -ItemType Directory -Force $runtime | Out-Null
if (!(Test-Path -LiteralPath (Join-Path $cluster 'PG_VERSION'))) {
    $passwordFile = Join-Path $runtime 'init-password.txt'
    try {
        [IO.File]::WriteAllText($passwordFile, 'neko_local_dev', [Text.UTF8Encoding]::new($false))
        & (Join-Path $PostgresBin 'initdb.exe') -D $cluster -U neko --pwfile=$passwordFile -A scram-sha-256 --encoding=UTF8 --locale=C
        if ($LASTEXITCODE -ne 0) { throw 'Не удалось создать локальный кластер PostgreSQL.' }
    } finally { Remove-Item -LiteralPath $passwordFile -ErrorAction SilentlyContinue }
}
& (Join-Path $PostgresBin 'pg_ctl.exe') -D $cluster status *> $null
if ($LASTEXITCODE -ne 0) {
    & (Join-Path $PostgresBin 'pg_ctl.exe') -D $cluster -l (Join-Path $runtime 'postgres.log') -o '-h 127.0.0.1 -p 55432' -w start
    if ($LASTEXITCODE -ne 0) { throw 'Не удалось запустить PostgreSQL. См. .runtime/postgres.log.' }
}
$previousPassword = $env:PGPASSWORD
try {
    $env:PGPASSWORD = 'neko_local_dev'
    foreach ($database in @('neko_plush', 'neko_plush_test')) {
        $exists = & (Join-Path $PostgresBin 'psql.exe') -h 127.0.0.1 -p 55432 -U neko -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$database'"
        if ($LASTEXITCODE -ne 0) { throw 'Не удалось подключиться к локальной базе.' }
        if ($exists -ne '1') {
            & (Join-Path $PostgresBin 'createdb.exe') -h 127.0.0.1 -p 55432 -U neko $database
            if ($LASTEXITCODE -ne 0) { throw "Не удалось создать базу $database." }
        }
    }
} finally { $env:PGPASSWORD = $previousPassword }
Write-Host 'PostgreSQL: 127.0.0.1:55432; database: neko_plush'
