[CmdletBinding()]
param(
  [string]$OutputPath = 'dist/events-lambda.zip'
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$artifactPath = Join-Path $projectRoot '.aws-sam\build\EventsFunction\lambda.mjs'
$destinationPath = Join-Path $projectRoot $OutputPath
$destinationDirectory = Split-Path -Parent $destinationPath

Push-Location $projectRoot

try {
  & node scripts/run-sam.mjs build
  if ($LASTEXITCODE -ne 0) {
    throw 'SAM build failed.'
  }

  New-Item -ItemType Directory -Force -Path $destinationDirectory | Out-Null
  Remove-Item -Force -ErrorAction SilentlyContinue $destinationPath
  Compress-Archive -Path $artifactPath -DestinationPath $destinationPath

  Write-Host "Lambda ZIP created: $destinationPath"
} finally {
  Pop-Location
}