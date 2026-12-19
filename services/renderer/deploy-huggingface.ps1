<#
Uploads this folder (the render worker) to your Hugging Face Space.
Hugging Face then builds the Dockerfile on its own servers: Docker is not
needed on this PC.

Usage, from services\renderer:
  .\deploy-huggingface.ps1 -Space yourname/yearwrapped-worker

The first time, git asks you to sign in: your Hugging Face username, and as
the password an access token with "Write" permission
(huggingface.co > Settings > Access Tokens). Windows remembers it after that.
Run it again any time the worker code changes.
#>
param(
  [Parameter(Mandatory = $true)]
  [ValidatePattern('^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$')]
  [string]$Space
)

$ErrorActionPreference = "Stop"
$source = $PSScriptRoot
$work = Join-Path ([System.IO.Path]::GetTempPath()) ("hf-space-" + [guid]::NewGuid().ToString("N"))

try {
  Write-Host "Downloading the Space $Space ..."
  # Hugging Face only accepts binary files (our fonts) through Git LFS.
  git lfs install --skip-repo | Out-Null
  git clone --depth 1 "https://huggingface.co/spaces/$Space" $work
  if ($LASTEXITCODE -ne 0) { throw "Couldn't open the Space. Check the name (yourname/space-name) and that you created it as a Docker Space." }

  Write-Host "Copying the worker files ..."
  # /MIR makes the Space match this folder; never copy dependencies, renders or local secrets.
  robocopy $source $work /MIR /XD node_modules out .git /XF .env *.log deploy-huggingface.ps1 .gitattributes /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "Copying files failed (robocopy exit code $LASTEXITCODE)." }

  Push-Location $work
  try {
    git lfs track "*.woff2" "*.woff" "*.ttf" "*.otf" "*.png" "*.jpg" "*.mp3" | Out-Null
    git add -A
    git diff --cached --quiet
    if ($LASTEXITCODE -eq 0) {
      Write-Host "The Space already has this exact code. Nothing to upload."
      return
    }
    git -c user.name="YearWrapped deploy" -c user.email="deploy@localhost" commit -m "Update render worker" | Out-Null
    Write-Host "Uploading ..."
    git push
    if ($LASTEXITCODE -ne 0) { throw "Upload failed. Use a Hugging Face access token with Write permission as the password." }
  } finally {
    Pop-Location
  }

  Write-Host ""
  Write-Host "Done. Hugging Face is now building the worker (about 5 to 10 minutes)."
  Write-Host "Watch it at https://huggingface.co/spaces/$Space (the Logs button shows progress)."
} finally {
  if (Test-Path $work) { Remove-Item -Recurse -Force $work }
}
