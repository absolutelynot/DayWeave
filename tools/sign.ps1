[CmdletBinding()]
param([switch]$InitializeKey, [switch]$Offline)
. (Join-Path $PSScriptRoot 'environment.ps1')

$Signing = Join-Path $LocalRoot 'signing'
$Store = Join-Path $Signing 'dayweave.p12'
$PasswordFile = Join-Path $Signing 'password.dpapi'
$Certificate = Join-Path $Root 'release-certificate.sha256'
$OutputDir = Join-Path $LocalRoot "releases\$Version"
$Source = Join-Path $Root 'app\build\outputs\apk\release\app-release-unsigned.apk'
$Package = Join-Path $OutputDir 'DayWeave.apk'
$DigestFile = Join-Path $OutputDir 'SHA256SUMS.txt'
if ($InitializeKey) {
    if ((Test-Path -LiteralPath $Store) -or (Test-Path -LiteralPath $PasswordFile) -or (Test-Path -LiteralPath $Certificate)) {
        throw 'A release identity already exists. Never replace an existing signing key.'
    }
} elseif (!(Test-Path -LiteralPath $Store) -or !(Test-Path -LiteralPath $PasswordFile) -or !(Test-Path -LiteralPath $Certificate)) {
    throw 'Original key, DPAPI credential or pinned certificate missing. Restore the release identity first.'
}

$Tasks = @(':app:lintRelease', ':app:assembleRelease')
if ($Offline) { $Tasks += '--offline' }
Invoke-DayBuild $Tasks
if (!(Test-Path -LiteralPath $Source)) { throw 'Missing unsigned release' }
if (!(Test-Path -LiteralPath $OutputDir)) { New-Item -ItemType Directory -Path $OutputDir | Out-Null }
try {
    if ($InitializeKey) {
        if (!(Test-Path -LiteralPath $Signing)) { New-Item -ItemType Directory -Path $Signing | Out-Null }
        $identity = [Security.Principal.WindowsIdentity]::GetCurrent().User
        $acl = New-Object Security.AccessControl.DirectorySecurity
        $acl.SetAccessRuleProtection($true, $false)
        $grant = New-Object Security.AccessControl.FileSystemAccessRule($identity,'FullControl','ContainerInherit, ObjectInherit','None','Allow')
        $acl.AddAccessRule($grant)
        Set-Acl -LiteralPath $Signing -AclObject $acl
        $random = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($random) } finally { $rng.Dispose() }
        $env:DW_STORE_PASS = [Convert]::ToBase64String($random)
        $secret = ConvertTo-SecureString $env:DW_STORE_PASS -AsPlainText -Force
        ConvertFrom-SecureString $secret | Set-Content -LiteralPath $PasswordFile -Encoding Ascii
        & $KeyTool -genkeypair -alias dayweave -keyalg RSA -keysize 3072 -validity 15000 -dname 'CN=DayWeave, O=DayWeave' -storetype PKCS12 -keystore $Store -storepass:env DW_STORE_PASS
        if ($LASTEXITCODE -ne 0) { throw 'Key generation failed' }
    } else {
        $secret = (Get-Content -Raw -LiteralPath $PasswordFile).Trim() | ConvertTo-SecureString
        $env:DW_STORE_PASS = (New-Object System.Net.NetworkCredential('', $secret)).Password
    }
    & $ApkSigner sign --ks $Store --ks-key-alias dayweave --ks-pass env:DW_STORE_PASS --v4-signing-enabled false --out $Package $Source
    if ($LASTEXITCODE -ne 0) { throw 'APK signing failed.' }
} finally {
    $env:DW_STORE_PASS = $null
    if ($secret) { $secret.Dispose() }
}
$Check = (& $ApkSigner verify --verbose --print-certs $Package | Out-String)
if ($LASTEXITCODE -ne 0 -or $Check -notmatch 'certificate SHA-256 digest: ([a-fA-F0-9]{64})') {
    throw 'Cannot verify signing certificate.'
}
$Signer = $Matches[1].ToLowerInvariant()
if ($InitializeKey) { $Signer | Set-Content -LiteralPath $Certificate -Encoding Ascii }
if ($Signer -ne (Get-Content -Raw -LiteralPath $Certificate).Trim()) { throw 'Signing certificate mismatch.' }
$Hash = (Get-FileHash -LiteralPath $Package -Algorithm SHA256).Hash.ToLowerInvariant()
"$Hash  DayWeave.apk" | Set-Content -LiteralPath $DigestFile -Encoding Ascii
Write-Host "Verified $Package"
Write-Host "Certificate $Signer"
Write-Host "File SHA256 $Hash"
