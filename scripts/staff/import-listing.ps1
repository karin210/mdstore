<#
.SYNOPSIS
Posts a listing bundle made by export-listing.ps1 in another environment
(e.g. production), as you: published at once (-Publish) or sent for review
(-Review).

.DESCRIPTION
Reads the bundle (a folder, or its .zip): listing.json, the files it names under
files\, the screenshots under screenshots\ and the file translations under
translations\. Edit any of them first if the target needs something different.

Then it signs in as an admin (see mdstore-staff.ps1 for the environment
variables), uploads the screenshots to your own folder in the target's Storage
(the site only accepts screenshots there), and sends the listing to the staff
endpoint, POST /api/v1/staff/listings. The site checks it with the upload
form's rules and posts it under your account, with a new slug from its title;
the co-authors are added by username (any the target doesn't have are listed),
and the file translations are saved on its first revision. A published post is
translated automatically once it is live, as from the upload form.

If the site refuses the listing, the screenshots just uploaded are deleted
again and the reasons are listed by field (the upload form's guidance keys).

.PARAMETER Bundle
The bundle folder, or the .zip export-listing.ps1 -Zip made.

.PARAMETER Environment
The environment to post to, e.g. prod: picks the MDSTORE_PROD_* variables.
Without it, the unprefixed MDSTORE_* variables (production by default).

.PARAMETER Publish
Post it live at once (no review, no "Reviewed" badge).

.PARAMETER Review
Send it for review first, as the upload form's "send for review" does.

.PARAMETER DryRun
Read and check the bundle and print what would be sent, without signing in.

.EXAMPLE
pwsh scripts\staff\import-listing.ps1 `
  -Bundle .\form-polish.listing -Environment prod -Review
#>
[CmdletBinding(DefaultParameterSetName = 'Review')]
param(
    [Parameter(Mandatory)]
    [string]$Bundle,

    [string]$Environment,

    [Parameter(Mandatory, ParameterSetName = 'Publish')]
    [switch]$Publish,

    [Parameter(Mandatory, ParameterSetName = 'Review')]
    [switch]$Review,

    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'mdstore-staff.ps1')

# The same limits as the upload form (src/lib/validation/promptPost.ts), checked early to fail before uploading.
$max_image_bytes = 2MB
$image_types = @{ '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp' }

# ---------------------------------------------------------------------------
# Reading the bundle
# ---------------------------------------------------------------------------

$bundle_path = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Bundle)
$temporary_folder = $null
if (Test-Path -LiteralPath $bundle_path -PathType Leaf) {
    if ([System.IO.Path]::GetExtension($bundle_path) -ne '.zip') { throw "$bundle_path is neither a folder nor a .zip." }
    $temporary_folder = Join-Path ([System.IO.Path]::GetTempPath()) "mdstore-listing-$([guid]::NewGuid())"
    Expand-Archive -LiteralPath $bundle_path -DestinationPath $temporary_folder
    $folder = $temporary_folder
} elseif (Test-Path -LiteralPath $bundle_path -PathType Container) {
    $folder = $bundle_path
} else {
    throw "No bundle at $bundle_path."
}

try {
    $manifest = Read-MdstoreText (Join-Path $folder 'listing.json') | ConvertFrom-Json -AsHashtable -DateKind String
    if ($manifest.format -ne 'mdstore-listing' -or $manifest.format_version -ne 1) {
        throw "listing.json isn't an mdstore listing bundle (format '$($manifest.format)' version '$($manifest.format_version)')."
    }
    foreach ($field in 'kind', 'category', 'title', 'tagline', 'summary', 'file_name') {
        if ([string]::IsNullOrWhiteSpace($manifest[$field])) { throw "listing.json has no $field." }
    }

    Assert-MdstoreRelativePath $manifest.file_name 'the main file'
    $content = Read-MdstoreText (Join-Path $folder "files/$($manifest.file_name)")
    $extra_files = @(foreach ($path in @($manifest.extra_files ?? @())) {
            Assert-MdstoreRelativePath $path 'an extra file'
            [ordered]@{ path = $path; content = Read-MdstoreText (Join-Path $folder "files/$path") }
        })

    $screenshots = @(foreach ($example in @($manifest.output_examples ?? @())) {
            Assert-MdstoreRelativePath $example.file 'a screenshot'
            $file = Get-Item -LiteralPath (Join-Path $folder $example.file) -ErrorAction SilentlyContinue
            if (-not $file) { throw "Missing screenshot: $($example.file)" }
            $type = $image_types[$file.Extension.ToLowerInvariant()]
            if (-not $type) { throw "$($example.file) isn't a PNG, JPEG or WebP image." }
            if ($file.Length -eq 0 -or $file.Length -gt $max_image_bytes) { throw "$($example.file) must be between 1 byte and 2 MB." }
            [pscustomobject]@{ File = $file; Type = $type; Caption = [string]($example.caption ?? '') }
        })
    if ($screenshots.Count -eq 0) { throw 'listing.json lists no screenshot; a listing needs at least one.' }

    $file_translations = [ordered]@{}
    if ($manifest.file_translations) {
        foreach ($locale in $manifest.file_translations.Keys) {
            Assert-MdstoreRelativePath $manifest.file_translations[$locale] 'a translation'
            $file_translations[$locale] = Read-MdstoreText (Join-Path $folder $manifest.file_translations[$locale])
        }
    }
    $extra_file_translations = [ordered]@{}
    if ($manifest.extra_file_translations) {
        foreach ($locale in $manifest.extra_file_translations.Keys) {
            $by_path = [ordered]@{}
            foreach ($path in $manifest.extra_file_translations[$locale].Keys) {
                Assert-MdstoreRelativePath $manifest.extra_file_translations[$locale][$path] 'a translation'
                $by_path[$path] = Read-MdstoreText (Join-Path $folder $manifest.extra_file_translations[$locale][$path])
            }
            $extra_file_translations[$locale] = $by_path
        }
    }
    $translation_count = $file_translations.Count + [int]($extra_file_translations.Values | ForEach-Object { $_.Count } | Measure-Object -Sum).Sum

    $how = if ($Publish) { 'publish it at once' } else { 'send it for review' }
    Write-Output "Bundle: $($manifest.title) ($($manifest.kind), $($manifest.category)), from $($manifest.exported_from ?? 'unknown') $($manifest.slug)"
    Write-Output "- $(1 + $extra_files.Count) file(s), $($screenshots.Count) screenshot(s), $(@($manifest.coauthors).Count) co-author(s), $translation_count file translation(s)"

    if ($DryRun) {
        Write-Output "Dry run: would $how; nothing sent."
        return
    }

    # -----------------------------------------------------------------------
    # Upload the screenshots, then post the listing
    # -----------------------------------------------------------------------

    $staff = Connect-MdstoreStaff -Environment $Environment
    $storage_headers = @{ apikey = $staff.SupabaseKey; Authorization = "Bearer $($staff.AccessToken)" }
    $bucket_url = "$($staff.SupabaseUrl)/storage/v1/object/output-examples"
    $uploaded = [System.Collections.Generic.List[string]]::new()

    function Remove-UploadedScreenshots {
        if ($uploaded.Count -eq 0) { return }
        try {
            Invoke-RestMethod -Method Delete -Uri $bucket_url -Headers $storage_headers -ContentType 'application/json' `
                -Body (@{ prefixes = @($uploaded) } | ConvertTo-Json) | Out-Null
        } catch {
            Write-Warning "Couldn't delete the screenshots just uploaded: $($uploaded -join ', ')"
        }
    }

    try {
        $output_examples = @(foreach ($screenshot in $screenshots) {
                # The path the form gives an upload: <user id>/<random id>.<extension> (the database checks the shape).
                $extension = if ($screenshot.Type -eq 'image/jpeg') { 'jpg' } else { $screenshot.Type.Substring(6) }
                $path = "$($staff.UserId)/$([guid]::NewGuid().ToString()).$extension"
                Invoke-RestMethod -Method Post -Uri "$bucket_url/$path" -InFile $screenshot.File.FullName `
                    -Headers ($storage_headers + @{ 'cache-control' = 'max-age=31536000' }) -ContentType $screenshot.Type | Out-Null
                $uploaded.Add($path)
                [ordered]@{ path = $path; caption = $screenshot.Caption }
            })
    } catch {
        $message = Get-MdstoreErrorMessage $_
        Remove-UploadedScreenshots
        throw "Couldn't upload the screenshots to $($staff.SupabaseUrl): $message"
    }

    $body = [ordered]@{
        format                  = $manifest.format
        format_version          = $manifest.format_version
        kind                    = $manifest.kind
        category                = $manifest.category
        title                   = $manifest.title
        tagline                 = $manifest.tagline
        summary                 = $manifest.summary
        meant_for               = @($manifest.meant_for ?? @())
        highlights              = @($manifest.highlights ?? @())
        usage_steps             = @($manifest.usage_steps ?? @())
        file_name               = $manifest.file_name
        content                 = $content
        extra_files             = $extra_files
        output_examples         = $output_examples
        coauthors               = @($manifest.coauthors ?? @())
        file_translations       = $file_translations
        extra_file_translations = $extra_file_translations
        publish                 = [bool]$Publish
    }

    try {
        $result = Invoke-RestMethod -Method Post -Uri "$($staff.ApiUrl)/api/v1/staff/listings" `
            -Headers @{ Authorization = "Bearer $($staff.AccessToken)" } -ContentType 'application/json; charset=utf-8' `
            -Body ([System.Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 10)))
    } catch {
        $message = Get-MdstoreErrorMessage $_
        Remove-UploadedScreenshots
        throw "The site refused the listing ($($staff.ApiUrl)): $message"
    }

    Write-Output ''
    Write-Output ("Posted to {0} ({1}) as {2}: {3}" -f $staff.Environment, $staff.ApiUrl, $result.status, $result.slug)
    Write-Output "- listing: $($result.url)"
    Write-Output "- review:  $($result.review_url)"
    if (@($result.coauthors_not_added).Count -gt 0) {
        Write-Warning "Co-authors not added (add them from the review): $($result.coauthors_not_added -join ', ')"
    }
    if (@($result.file_translations_not_saved).Count -gt 0) {
        Write-Warning "File translations not saved (add them on the review's File tab): $($result.file_translations_not_saved -join '; ')"
    }
} finally {
    if ($temporary_folder) { Remove-Item -LiteralPath $temporary_folder -Recurse -Force -ErrorAction SilentlyContinue }
}
