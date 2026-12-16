<#
.SYNOPSIS
Shared by the staff scripts that copy listings between environments
(export-listing.ps1, import-listing.ps1): signs in to one environment's
Supabase project as an admin and says where its site is.

.DESCRIPTION
Dot-source it, then call Connect-MdstoreStaff. Each environment is read from
environment variables. With -Environment dev (any name works), the variables
are prefixed with MDSTORE_DEV_; without it, they are the unprefixed ones
publish-prompt-test.ps1 (in mdstore-tests) reads:

- MDSTORE_[DEV_]API_URL: the site, e.g. http://localhost:3000 (without an
  environment name, it defaults to production);
- MDSTORE_[DEV_]SUPABASE_URL and MDSTORE_[DEV_]SUPABASE_KEY: the project's URL
  and publishable key (the site's NEXT_PUBLIC_SUPABASE_URL and
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; both are public by design);
- MDSTORE_[DEV_]ADMIN_EMAIL: your admin account in that project (falls back to
  MDSTORE_ADMIN_EMAIL);
- MDSTORE_[DEV_]ADMIN_PASSWORD (optional, falls back to MDSTORE_ADMIN_PASSWORD):
  otherwise the script asks for it.

The site and project URLs never fall back to the unprefixed ones, so a named
environment can't reach production by mistake.
#>

$script:mdstore_production_url = 'https://mdstore-seven.vercel.app'

function Get-MdstoreSetting {
    param([string]$Prefix, [string]$Name, [switch]$FallBack)
    $value = [Environment]::GetEnvironmentVariable("MDSTORE_$Prefix$Name")
    if ([string]::IsNullOrWhiteSpace($value) -and $FallBack) {
        $value = [Environment]::GetEnvironmentVariable("MDSTORE_$Name")
    }
    if ([string]::IsNullOrWhiteSpace($value)) { return $null }
    return $value.Trim()
}

function Connect-MdstoreStaff {
    [CmdletBinding()]
    param([string]$Environment)

    $prefix = if ($Environment) { "$($Environment.ToUpperInvariant())_" } else { '' }
    $label = if ($Environment) { $Environment } else { 'default' }
    $help = 'see the help of mdstore-staff.ps1'

    $api_url = Get-MdstoreSetting $prefix 'API_URL'
    if (-not $api_url) {
        if ($Environment) { throw "Set MDSTORE_${prefix}API_URL for the '$label' environment ($help)." }
        $api_url = $script:mdstore_production_url
    }
    $supabase_url = Get-MdstoreSetting $prefix 'SUPABASE_URL'
    $supabase_key = Get-MdstoreSetting $prefix 'SUPABASE_KEY'
    $email = Get-MdstoreSetting $prefix 'ADMIN_EMAIL' -FallBack
    foreach ($pair in @(@('SUPABASE_URL', $supabase_url), @('SUPABASE_KEY', $supabase_key), @('ADMIN_EMAIL', $email))) {
        if (-not $pair[1]) { throw "Set MDSTORE_$prefix$($pair[0]) for the '$label' environment ($help)." }
    }
    $password = Get-MdstoreSetting $prefix 'ADMIN_PASSWORD' -FallBack
    if (-not $password) {
        $password = [System.Net.NetworkCredential]::new('', (Read-Host "Password for $email ($label)" -AsSecureString)).Password
    }

    $supabase_url = $supabase_url.TrimEnd('/')
    try {
        $session = Invoke-RestMethod -Method Post -Uri "$supabase_url/auth/v1/token?grant_type=password" `
            -Headers @{ apikey = $supabase_key } -ContentType 'application/json' `
            -Body (@{ email = $email; password = $password } | ConvertTo-Json)
    } catch {
        throw "Couldn't sign in as $email at $supabase_url`: $($_.ErrorDetails.Message ?? $_.Exception.Message)"
    }

    return [pscustomobject]@{
        Environment = $label
        ApiUrl      = $api_url.TrimEnd('/')
        SupabaseUrl = $supabase_url
        SupabaseKey = $supabase_key
        AccessToken = $session.access_token
        UserId      = $session.user.id
    }
}

<#
The message of a failed request: the site's JSON error ({ status, message,
field_errors, issues }) when there is one, otherwise the exception's.
#>
function Get-MdstoreErrorMessage {
    param($ErrorRecord)
    $details = $ErrorRecord.ErrorDetails.Message
    if (-not $details) { return $ErrorRecord.Exception.Message }
    try {
        $body = $details | ConvertFrom-Json -AsHashtable -DateKind String
    } catch {
        return $details
    }
    $lines = @($body.message ?? $details)
    if ($body.field_errors) {
        foreach ($field in $body.field_errors.Keys) {
            $issue = $body.field_errors[$field]
            $values = if ($issue.values) { " ($(($issue.values.GetEnumerator() | ForEach-Object { "$($_.Key) $($_.Value)" }) -join ', '))" } else { '' }
            $lines += "  - ${field}: $($issue.key)$values"
        }
    }
    if ($body.issues) {
        foreach ($issue in $body.issues) { $lines += "  - $($issue.path -join '.'): $($issue.message)" }
    }
    if ($body.requestId) { $lines += "  (request id: $($body.requestId))" }
    return $lines -join [Environment]::NewLine
}

<# Text as UTF-8 without a BOM, the way the site stores uploads. #>
function Write-MdstoreText {
    param([string]$Path, [string]$Text)
    $folder = Split-Path -Parent $Path
    if ($folder) { New-Item -ItemType Directory -Force -Path $folder | Out-Null }
    [System.IO.File]::WriteAllText($Path, $Text, [System.Text.UTF8Encoding]::new($false))
}

<# A file's text, refusing anything that isn't UTF-8; a BOM is dropped, as the site's upload does. #>
function Read-MdstoreText {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { throw "Missing file: $Path" }
    try {
        $text = [System.Text.UTF8Encoding]::new($false, $true).GetString([System.IO.File]::ReadAllBytes($Path))
    } catch {
        throw "Not UTF-8 text: $Path"
    }
    return $text.TrimStart([char]0xFEFF)
}

<# A bundle path (forward slashes, relative) that stays inside the bundle folder. #>
function Assert-MdstoreRelativePath {
    param([string]$Path, [string]$What)
    if ([string]::IsNullOrWhiteSpace($Path) -or $Path -match '(^|[\\/])\.\.([\\/]|$)' -or $Path -match '^[\\/]' -or $Path -match ':') {
        throw "Unsafe path for $What`: '$Path'"
    }
}
