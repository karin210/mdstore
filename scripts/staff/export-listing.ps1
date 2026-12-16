<#
.SYNOPSIS
Saves a posted mdstore listing as a bundle folder, so import-listing.ps1 can
post it in another environment (e.g. from dev to production) without typing
it again.

.DESCRIPTION
Signs in as an admin (see mdstore-staff.ps1 for the environment variables),
reads one revision of the post from the site's staff endpoint,
GET /api/v1/staff/listings/<slug>, and writes:

  <Out>\listing.json        the listing's fields: kind, category, title, tagline,
                            summary, meant for, highlights, suggested use,
                            co-authors, and where each file below is
  <Out>\files\              the main .md file and the extra files at their paths
  <Out>\screenshots\        the output examples, 01.png, 02.jpg…, with their
                            captions in listing.json
  <Out>\translations\<xx>\  the reviewers' translations of the files, if any

Every part can be edited before importing. The newest revision is exported
unless -Revision names another one. The machine translations of the listing's
text, ratings, reviews and test runs are not exported: the target translates
again when the post goes live, and the staff publish test runs to each
environment with publish-prompt-test.ps1.

.PARAMETER Slug
The post's slug in the source environment.

.PARAMETER Environment
The environment to read from, e.g. dev: picks the MDSTORE_DEV_* variables.
Without it, the unprefixed MDSTORE_* variables (production by default).

.PARAMETER Revision
Optional. The revision number to export, instead of the newest one.

.PARAMETER Out
The bundle folder to create. Default: .\<slug>.listing in the current folder.

.PARAMETER Zip
Also pack the folder as <Out>.zip.

.PARAMETER Force
Replace the bundle folder (and .zip) if it already exists.

.EXAMPLE
pwsh scripts\staff\export-listing.ps1 `
  -Slug form-polish -Environment dev
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidatePattern('^[a-z0-9]+(-[a-z0-9]+)*$')]
    [string]$Slug,

    [string]$Environment,

    [ValidateRange(1, [int]::MaxValue)]
    [int]$Revision,

    [string]$Out,

    [switch]$Zip,

    [switch]$Force
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'mdstore-staff.ps1')

$out_folder = if ($Out) { $Out } else { Join-Path (Get-Location) "$Slug.listing" }
$out_folder = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($out_folder)
$zip_path = "$out_folder.zip"
if ((Test-Path -LiteralPath $out_folder) -and -not $Force) { throw "$out_folder already exists; pass -Force to replace it." }
if ($Zip -and (Test-Path -LiteralPath $zip_path) -and -not $Force) { throw "$zip_path already exists; pass -Force to replace it." }

$staff = Connect-MdstoreStaff -Environment $Environment
$uri = "$($staff.ApiUrl)/api/v1/staff/listings/$Slug"
if ($Revision) { $uri += "?revision=$Revision" }

try {
    $response = Invoke-WebRequest -Method Get -Uri $uri -Headers @{ Authorization = "Bearer $($staff.AccessToken)" }
} catch {
    throw "The site refused the export ($($staff.ApiUrl)): $(Get-MdstoreErrorMessage $_)"
}
# Decoded here as UTF-8 whatever the headers say, and dates left as text.
$listing = [System.Text.Encoding]::UTF8.GetString($response.RawContentStream.ToArray()) |
    ConvertFrom-Json -AsHashtable -DateKind String
if ($listing.format -ne 'mdstore-listing' -or $listing.format_version -ne 1) {
    throw "Unexpected answer from $uri (format '$($listing.format)' version '$($listing.format_version)')."
}

if (Test-Path -LiteralPath $out_folder) { Remove-Item -LiteralPath $out_folder -Recurse -Force }
New-Item -ItemType Directory -Path $out_folder | Out-Null

try {
    # The files.
    Assert-MdstoreRelativePath $listing.file_name 'the main file'
    Write-MdstoreText (Join-Path $out_folder "files/$($listing.file_name)") $listing.content
    $extra_paths = @(foreach ($file in $listing.extra_files) {
            Assert-MdstoreRelativePath $file.path 'an extra file'
            Write-MdstoreText (Join-Path $out_folder "files/$($file.path)") $file.content
            $file.path
        })

    # The screenshots, downloaded from the public bucket.
    $extensions = @{ png = 'png'; jpg = 'jpg'; jpeg = 'jpg'; webp = 'webp' }
    $index = 0
    $examples = @(foreach ($example in $listing.output_examples) {
            $index++
            if (-not $example.url) { throw "The site has no address for screenshot $index ($($example.path))." }
            $extension = $extensions[[System.IO.Path]::GetExtension($example.path).TrimStart('.').ToLowerInvariant()] ?? 'png'
            $relative = 'screenshots/{0:D2}.{1}' -f $index, $extension
            New-Item -ItemType Directory -Force -Path (Join-Path $out_folder 'screenshots') | Out-Null
            Invoke-WebRequest -Uri $example.url -OutFile (Join-Path $out_folder $relative) | Out-Null
            [ordered]@{ file = $relative; caption = $example.caption }
        })

    # The reviewers' translations of the files, as files too.
    $file_translations = [ordered]@{}
    foreach ($locale in $listing.file_translations.Keys) {
        $relative = "translations/$locale/$($listing.file_name)"
        Write-MdstoreText (Join-Path $out_folder $relative) $listing.file_translations[$locale]
        $file_translations[$locale] = $relative
    }
    $extra_file_translations = [ordered]@{}
    foreach ($locale in $listing.extra_file_translations.Keys) {
        $by_path = [ordered]@{}
        foreach ($path in $listing.extra_file_translations[$locale].Keys) {
            Assert-MdstoreRelativePath $path 'a translated file'
            $relative = "translations/$locale/$path"
            Write-MdstoreText (Join-Path $out_folder $relative) $listing.extra_file_translations[$locale][$path]
            $by_path[$path] = $relative
        }
        $extra_file_translations[$locale] = $by_path
    }

    $manifest = [ordered]@{
        format                  = $listing.format
        format_version          = $listing.format_version
        exported_from           = $staff.ApiUrl
        exported_at             = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
        slug                    = $listing.slug
        status                  = $listing.status
        revision                = $listing.revision
        owner                   = $listing.owner
        kind                    = $listing.kind
        category                = $listing.category
        title                   = $listing.title
        tagline                 = $listing.tagline
        summary                 = $listing.summary
        meant_for               = @($listing.meant_for)
        highlights              = @($listing.highlights)
        usage_steps             = @($listing.usage_steps)
        file_name               = $listing.file_name
        extra_files             = $extra_paths
        output_examples         = $examples
        coauthors               = @($listing.coauthors)
        file_translations       = $file_translations
        extra_file_translations = $extra_file_translations
    }
    Write-MdstoreText (Join-Path $out_folder 'listing.json') ($manifest | ConvertTo-Json -Depth 10)
} catch {
    Remove-Item -LiteralPath $out_folder -Recurse -Force -ErrorAction SilentlyContinue
    throw
}

if ($Zip) {
    Compress-Archive -Path (Join-Path $out_folder '*') -DestinationPath $zip_path -Force
}

Write-Output ("Exported revision {0} of {1} ({2}, {3}) from {4}:" -f $listing.revision, $listing.slug, $listing.status, $staff.Environment, $staff.ApiUrl)
Write-Output "- $(1 + $extra_paths.Count) file(s), $($examples.Count) screenshot(s), $(@($listing.coauthors).Count) co-author(s)"
Write-Output "- bundle: $out_folder$(if ($Zip) { " (and $zip_path)" })"
Write-Output "Import it with: import-listing.ps1 -Bundle `"$(if ($Zip) { $zip_path } else { $out_folder })`" -Environment <target> -Review (or -Publish)"
