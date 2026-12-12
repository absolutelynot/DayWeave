# Restore a portable backup only into a new Windows profile / empty signing folder.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Backup)
. (Join-Path $PSScriptRoot 'environment.ps1')
$Backup = (Resolve-Path -LiteralPath $Backup).Path
$Signing = Join-Path $LocalRoot 'signing'
$PinFile = Join-Path $Root 'release-certificate.sha256'
$Expected = (Get-Content -Raw -LiteralPath $PinFile).Trim()
if ($Expected -notmatch '^[a-fA-F0-9]{64}$') {throw 'Missing certificate fingerprint.'}
if (Test-Path -LiteralPath $Signing) {throw 'Existing signing directory. Refusing to overwrite it.'}
if ([IO.Path]::GetExtension($Backup) -ne '.p12') {throw 'Choose a portable .p12 backup.'}
$Password = Read-Host 'Portable backup password' -AsSecureString
try {
    $env:DW_BACKUP_PASS = (New-Object System.Net.NetworkCredential('', $Password)).Password
    $Cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2(
        $Backup, $Password, [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
    try {
        $Sha256 = [System.Security.Cryptography.SHA256]::Create()
        try { $Actual = [BitConverter]::ToString($Sha256.ComputeHash($Cert.RawData)).Replace('-','') }
        finally { $Sha256.Dispose() }
        if (!$Cert.HasPrivateKey -or $Actual -ne $Expected) {throw 'Backup does not match the pinned signing certificate.'}
    } finally { $Cert.Dispose() }
    & $KeyTool -list -keystore $Backup -storetype PKCS12 -storepass:env DW_BACKUP_PASS -alias dayweave
    if ($LASTEXITCODE -ne 0) {throw 'Cannot open the backup alias.'}

    # Prepare a new folder and publish it only after the key and its local credential both exist.
    $Staged = Join-Path $LocalRoot ('restore-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $Staged | Out-Null
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true,$false)
    $grant = New-Object Security.AccessControl.FileSystemAccessRule($identity,'FullControl','ContainerInherit, ObjectInherit','None','Allow')
    $acl.AddAccessRule($grant)
    Set-Acl -LiteralPath $Staged -AclObject $acl
    $random = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($random) } finally { $rng.Dispose() }
    $env:DW_LOCAL_PASS = [Convert]::ToBase64String($random)
    $localPassword = ConvertTo-SecureString $env:DW_LOCAL_PASS -AsPlainText -Force
    ConvertFrom-SecureString $localPassword | Set-Content -LiteralPath (Join-Path $Staged 'password.dpapi') -Encoding Ascii
    $dest = Join-Path $Staged 'dayweave.p12'
    & $KeyTool -importkeystore -srckeystore $Backup -srcstoretype PKCS12 -srcstorepass:env DW_BACKUP_PASS -srcalias dayweave -destkeystore $dest -deststoretype PKCS12 -deststorepass:env DW_LOCAL_PASS -destkeypass:env DW_LOCAL_PASS -noprompt
    if ($LASTEXITCODE -ne 0) {throw 'Restore failed. Original backup preserved.'}
    & $KeyTool -list -keystore $dest -storetype PKCS12 -storepass:env DW_LOCAL_PASS -alias dayweave
    if ($LASTEXITCODE -ne 0) { throw 'Unable to verify the restored key.' }
    Rename-Item -LiteralPath $Staged -NewName 'signing'
    Write-Host "Restored certificate $Expected"
} finally {
    $env:DW_LOCAL_PASS = $null
    $env:DW_BACKUP_PASS = $null
    foreach ($secret in @($Password,$localPassword)) { if ($secret) { $secret.Dispose() } }
}
