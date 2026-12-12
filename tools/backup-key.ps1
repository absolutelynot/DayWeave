# Export an encrypted, password-protected signing identity for a different machine.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Destination)
. (Join-Path $PSScriptRoot 'environment.ps1')
$Destination = [IO.Path]::GetFullPath($Destination)
if ($Destination.StartsWith($Root + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Choose a path outside the repository.' }
if ([IO.Path]::GetExtension($Destination) -ne '.p12' -or (Test-Path -LiteralPath $Destination)) { throw 'Choose a new .p12 file.' }
$Store = Join-Path $LocalRoot 'signing\dayweave.p12'
$PasswordFile = Join-Path $LocalRoot 'signing\password.dpapi'
try {
    $secret = (Get-Content -Raw -LiteralPath $PasswordFile).Trim() | ConvertTo-SecureString
    $password = Read-Host 'New portable backup password (at least 16 characters)' -AsSecureString
    $confirmation = Read-Host 'Confirm the backup password' -AsSecureString
    $env:DW_NEW_PASS = (New-Object System.Net.NetworkCredential('', $password)).Password
    if ($password.Length -lt 16 -or $env:DW_NEW_PASS -cne (New-Object System.Net.NetworkCredential('', $confirmation)).Password) {
        throw 'Invalid or mismatched passwords.'
    }
    $env:DW_OLD_PASS = (New-Object System.Net.NetworkCredential('', $secret)).Password
    & $KeyTool -importkeystore -srckeystore $Store -srcstoretype PKCS12 -srcstorepass:env DW_OLD_PASS -srcalias dayweave -destkeystore $Destination -deststoretype PKCS12 -deststorepass:env DW_NEW_PASS -destkeypass:env DW_NEW_PASS -noprompt
    if ($LASTEXITCODE -ne 0) { throw 'Export failed.' }
    & $KeyTool -list -keystore $Destination -storetype PKCS12 -storepass:env DW_NEW_PASS -alias dayweave
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read exported key.' }
} finally {
    $env:DW_NEW_PASS = $null
    $env:DW_OLD_PASS = $null
    foreach ($value in @($password,$confirmation,$secret)) { if ($value) { $value.Dispose() } }
}
