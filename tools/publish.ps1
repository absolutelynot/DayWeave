# Publish a previously signed APK. No signing secrets are sent to GitHub.
[CmdletBinding()]
param([switch]$Publish,[string]$Repo = 'absolutelynot/DayWeave')
. (Join-Path $PSScriptRoot 'environment.ps1')
if ($Repo -notmatch '^[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+$') {throw 'Expected owner/repository.'}
$GH = Join-Path $LocalRoot 'gh\bin\gh.exe'
if (!(Test-Path -LiteralPath $GH)) { $GH = (Get-Command gh.exe).Source }
$Tag = "v$Version"
$Apk = Join-Path $LocalRoot "releases\$Version\DayWeave.apk"
$HashFile = Join-Path $LocalRoot "releases\$Version\SHA256SUMS.txt"
$ReleaseNotes = Join-Path $Root "releases\$Tag.md"
$Pinned = (Get-Content -Raw -LiteralPath (Join-Path $Root 'release-certificate.sha256')).Trim()
$env:GH_NO_UPDATE_NOTIFIER = '1'
Push-Location -LiteralPath $Root
try {
    $Url = (& git remote get-url origin | Out-String).Trim()
    if ($Url -notin @("https://github.com/$Repo.git","https://github.com/$Repo","git@github.com:$Repo.git")) {throw 'Unexpected origin.'}
    $Changes = (& git status --porcelain | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $Changes) {throw 'Commit or stash local changes before publishing.'}
    if (!(Test-Path -LiteralPath $ReleaseNotes)) {throw "Missing $ReleaseNotes"}
    $Hash = (Get-FileHash -LiteralPath $Apk -Algorithm SHA256).Hash.ToLowerInvariant()
    if ((Get-Content -LiteralPath $HashFile -Raw).Trim() -cne "$Hash  DayWeave.apk") {throw 'Digest mismatch.'}
    $Verify = (& $ApkSigner verify --print-certs $Apk | Out-String)
    if ($LASTEXITCODE -ne 0 -or $Verify -notmatch "certificate SHA-256 digest: $Pinned") {throw 'Wrong signing identity.'}
    $Badging = (& (Join-Path $BuildTools 'aapt.exe') dump badging $Apk | Out-String)
    if ($LASTEXITCODE -ne 0 -or !$Badging.Contains("versionName='$Version'") -or !$Badging.Contains("name='app.dayweave.mobile'") -or $Badging -match 'application-debuggable|android.permission.INTERNET') {
        throw 'Wrong APK metadata or permissions.'
    }
    $Head = (& git rev-parse HEAD | Out-String).Trim()
    $RemoteHead = (& git ls-remote origin refs/heads/main | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or !$RemoteHead.StartsWith($Head)) {throw 'Push the reviewed commit to main first.'}
    $RemoteTag = (& git ls-remote origin "refs/tags/$Tag" "refs/tags/$Tag^{}" | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or ($RemoteTag -and $RemoteTag -notmatch $Head)) {throw 'Remote tag conflict or unavailable remote.'}
    $LocalTag = (& git tag --list $Tag | Out-String).Trim()
    if ($LocalTag -and ((& git rev-list -n 1 $Tag | Out-String).Trim() -ne $Head)) {throw 'Local tag is not HEAD.'}
    $Releases = (& $GH release list --repo $Repo --limit 100 --json tagName --jq '.[].tagName')
    if ($LASTEXITCODE -ne 0) {throw 'Sign in with gh auth login and check repository permissions.'}
    if ($Tag -in $Releases) {throw 'This version has already been released. Never replace its assets.'}
    Write-Host "Verified $Repo $Tag $Head $Hash"
    if (!$Publish) {Write-Host 'Dry run complete. Add -Publish to publish the signed APK.';return}
    if (!$RemoteTag) {
        if (!$LocalTag) {
            & git tag -a $Tag -m "DayWeave $Version" $Head
            if ($LASTEXITCODE -ne 0) {throw 'Could not create tag.'}
        }
        & git push origin "refs/tags/$Tag"
        if ($LASTEXITCODE -ne 0) {throw 'Could not push tag.'}
    }
    & $GH release create $Tag $Apk $HashFile --repo $Repo --verify-tag --title "DayWeave $Tag" --notes-file $ReleaseNotes --latest
    if ($LASTEXITCODE -ne 0) {throw 'Release creation failed. Inspect the remote draft before retrying.'}
    & $GH release view $Tag --repo $Repo --json url,tagName,isDraft,assets
    if ($LASTEXITCODE -ne 0) {throw 'Release verification failed.'}
} finally {Pop-Location}
