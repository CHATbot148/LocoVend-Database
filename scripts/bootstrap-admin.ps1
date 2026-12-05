$ErrorActionPreference = 'Stop'

function Convert-SecureStringToPlainText {
  param([System.Security.SecureString]$Value)

  $pointer = [IntPtr]::Zero
  try {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  } finally {
    if ($pointer -ne [IntPtr]::Zero) {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
  }
}

$databaseSecure = Read-Host 'Paste the direct Neon MAIN connection URL (input hidden)' -AsSecureString
$passwordSecure = Read-Host 'Choose a new admin password (minimum 12 characters; input hidden)' -AsSecureString
$passwordConfirmSecure = Read-Host 'Re-enter the admin password (input hidden)' -AsSecureString
$adminEmail = Read-Host 'First superadmin email address'
$adminEmailConfirm = Read-Host 'Re-enter the superadmin email address'
$databaseUrl = Convert-SecureStringToPlainText $databaseSecure
$password = Convert-SecureStringToPlainText $passwordSecure
$passwordConfirm = Convert-SecureStringToPlainText $passwordConfirmSecure

if ($password -cne $passwordConfirm) {
  throw 'The passwords did not match; no database connection was made.'
}
if ([string]::IsNullOrWhiteSpace($adminEmail) -or $adminEmail.Trim() -ine $adminEmailConfirm.Trim()) {
  throw 'The superadmin email addresses did not match; no database connection was made.'
}

$adminName = Read-Host 'Admin display name'
if ([string]::IsNullOrWhiteSpace($adminName)) {
  throw 'A non-empty admin display name is required.'
}

$exitCode = 1
try {
  $env:ADMIN_BOOTSTRAP_DATABASE_URL = $databaseUrl
  $env:ADMIN_BOOTSTRAP_EMAIL = $adminEmail.Trim()
  $env:ADMIN_BOOTSTRAP_NAME = $adminName
  $env:ADMIN_BOOTSTRAP_PASSWORD = $password
  & node (Join-Path $PSScriptRoot 'bootstrap-admin.js')
  $exitCode = $LASTEXITCODE
} finally {
  Remove-Item Env:ADMIN_BOOTSTRAP_DATABASE_URL -ErrorAction SilentlyContinue
  Remove-Item Env:ADMIN_BOOTSTRAP_EMAIL -ErrorAction SilentlyContinue
  Remove-Item Env:ADMIN_BOOTSTRAP_NAME -ErrorAction SilentlyContinue
  Remove-Item Env:ADMIN_BOOTSTRAP_PASSWORD -ErrorAction SilentlyContinue
  $databaseSecure.Dispose()
  $passwordSecure.Dispose()
  $passwordConfirmSecure.Dispose()
  $databaseUrl = $null
  $password = $null
  $passwordConfirm = $null
  $adminEmail = $null
  $adminEmailConfirm = $null
}

if ($exitCode -ne 0) {
  throw "First-admin bootstrap exited with code $exitCode."
}
