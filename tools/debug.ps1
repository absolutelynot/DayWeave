[CmdletBinding()]
param([string]$Serial, [switch]$Offline, [switch]$Log, [switch]$NoBuild)
. (Join-Path $PSScriptRoot 'environment.ps1')
if (!$NoBuild) {
    $Tasks = @(':app:assembleDebug')
    if ($Offline) { $Tasks += '--offline' }
    Invoke-DayBuild $Tasks
}
if (!(Test-Path -LiteralPath $Adb)) { throw 'Install Android SDK Platform Tools.' }
# Never fall back to the first device if a dedicated instance was configured.
if (!$Serial -and $Config.ldHome -and $Config.instance) {
    $ConsoleTool = Join-Path $Config.ldHome 'ldconsole.exe'
    $Instance = [string]$Config.instance
    if ($Instance -notmatch '^[A-Za-z0-9_-]+$') { throw 'Invalid simulator name.' }
    $Listing = @(& $ConsoleTool list2 | Where-Object { $_ -match "^[0-9]+,$Instance," })
    if ($Listing.Count -ne 1) { throw 'Dedicated instance not found. Supply -Serial to select a device.' }
    $Parts = $Listing[0] -split ','
    $Serial = 'emulator-' + (5554 + 2 * [int]$Parts[0])
    if ($Parts[4] -ne '1') {
        Write-Host "Starting LDPlayer $Instance"
        & $ConsoleTool launch --name $Instance
    }
} elseif (!$Serial) {
    $Targets = @(& $Adb devices | Where-Object { $_ -match '^\S+\s+device$' })
    if ($Targets.Count -ne 1) { throw 'Connect exactly one device or supply -Serial.' }
    $Serial = ($Targets[0] -split '\s+')[0]
}
if ($Serial -notmatch '^[A-Za-z0-9._:-]+$') { throw 'Invalid adb serial' }
# An emulator can remain listed as "device" even when its shell is frozen.
# Cap each read without restarting ADB or interfering with other devices.
function Test-DayWeaveBoot {
    $query = New-Object System.Diagnostics.Process
    try {
        $query.StartInfo.FileName = $Adb
        $query.StartInfo.Arguments = "-s $Serial shell getprop sys.boot_completed"
        $query.StartInfo.UseShellExecute = $false
        $query.StartInfo.CreateNoWindow = $true
        $query.StartInfo.RedirectStandardOutput = $true
        $query.StartInfo.RedirectStandardError = $true
        if (!$query.Start()) { return $false }
        if (!$query.WaitForExit(4000)) {
            if (!$query.HasExited) { $query.Kill() }
            return $false
        }
        return ($query.ExitCode -eq 0 -and $query.StandardOutput.ReadToEnd().Trim() -eq '1')
    } finally { $query.Dispose() }
}
$ready = $false
$deadline = (Get-Date).AddSeconds(110)
do {
    if ((& $Adb devices) -match ("^" + [regex]::Escape($Serial) + "\s+device$")) {
        if (Test-DayWeaveBoot) { $ready = $true; break }
    }
    Start-Sleep -Seconds 2
} while ((Get-Date) -lt $deadline)
if (!$ready) { throw "$Serial is unavailable. Check local ADB debugging and try again." }
$apk = Join-Path $Root 'app\build\outputs\apk\debug\app-debug.apk'
& $Adb -s $Serial install -r $apk
if ($LASTEXITCODE -ne 0) { throw 'Debug installation failed. Existing data was not removed.' }
& $Adb -s $Serial shell am start -W -n 'app.dayweave.mobile.debug/app.dayweave.mobile.MainActivity'
if ($LASTEXITCODE -ne 0) { throw 'App did not start.' }
$AppPid = ''
for ($i = 0; $i -lt 10; $i++) {
    $AppPid = (& $Adb -s $Serial shell pidof app.dayweave.mobile.debug | Out-String).Trim()
    if ($AppPid -match '^\d+$') { break }
    Start-Sleep -Milliseconds 400
}
if ($AppPid -notmatch '^\d+$') { throw 'Debug application did not stay running. Check logcat.' }
Write-Host "DayWeave debug on $Serial (pid $AppPid)"
Write-Host 'Use chrome://inspect/#devices for the WebView or attach an Android Studio debugger.'
if ($Log -and $AppPid -match '^\d+$') { & $Adb -s $Serial logcat "--pid=$AppPid" }
