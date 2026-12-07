param([switch]$SkipBuild)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
if (!$env:JAVA_HOME -and (Test-Path -LiteralPath 'C:\Program Files\Java\jdk-24')) { $env:JAVA_HOME = 'C:\Program Files\Java\jdk-24' }
if (!$env:JAVA_HOME) { throw 'Set JAVA_HOME to a JDK 21 or newer.' }
$env:MAVEN_USER_HOME = Join-Path $projectRoot '.tools\m2'
$env:MAVEN_OPTS = "-Dmaven.repo.local=$projectRoot\.tools\repository"
Push-Location (Join-Path $projectRoot 'backend')
try {
    if (!$SkipBuild) {
        & .\mvnw.cmd -B -ntp -DskipTests package
        if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' }
    }
    & (Join-Path $env:JAVA_HOME 'bin\java.exe') -jar target/backend-1.0.0.jar
} finally { Pop-Location }
