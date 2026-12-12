# Dot-source from a Windows PowerShell 5.1+ process. No machine-wide environment changes.
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$LocalRoot = if ($env:DAYWEAVE_HOME) { $env:DAYWEAVE_HOME } else { Join-Path (Split-Path $Root -Parent) 'DayWeave-Local' }
if (Test-Path -LiteralPath (Join-Path $LocalRoot 'jdk\bin\java.exe')) {
    $env:JAVA_HOME = Join-Path $LocalRoot 'jdk'
}
if (Test-Path -LiteralPath (Join-Path $LocalRoot 'sdk\platforms')) {
    $env:ANDROID_HOME = Join-Path $LocalRoot 'sdk'
} elseif (!$env:ANDROID_HOME -and $env:LOCALAPPDATA) {
    $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}
if (!$env:JAVA_HOME -or !$env:ANDROID_HOME) { throw 'Set JAVA_HOME and ANDROID_HOME (JDK 17, Android SDK platform 36).' }
if (Test-Path -LiteralPath $LocalRoot) {
    $env:GRADLE_USER_HOME = Join-Path $LocalRoot 'gradle-cache'
}
$BuildTools = Join-Path $env:ANDROID_HOME 'build-tools\35.0.0'
$KeyTool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
$ApkSigner = Join-Path $BuildTools 'apksigner.bat'
$Adb = Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
$Wrapper = Join-Path $Root 'gradlew.bat'
$Config = @{}
$ConfigFile = Join-Path $LocalRoot 'machine.json'
if (Test-Path -LiteralPath $ConfigFile) {
    $Config = Get-Content -Raw -LiteralPath $ConfigFile -Encoding UTF8 | ConvertFrom-Json
}
if ($Config.ldHome -and (Test-Path -LiteralPath (Join-Path $Config.ldHome 'adb.exe'))) {
    $Adb = Join-Path $Config.ldHome 'adb.exe'
}
$Version = (Get-Content -Raw -LiteralPath (Join-Path $Root 'version.txt')).Trim()
if ($Version -notmatch '^[1-9][0-9]{0,2}\.(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})$') { throw 'Invalid version.txt' }
$env:PATH = "$env:JAVA_HOME\bin;$BuildTools;$env:PATH"
function Invoke-DayBuild {
    param([string[]]$Tasks)
    Push-Location -LiteralPath $Root
    try {
        & $Wrapper --console=plain @Tasks
        if ($LASTEXITCODE -ne 0) { throw 'Gradle failed.' }
    } finally { Pop-Location }
}
