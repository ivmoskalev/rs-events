[CmdletBinding()]
param(
  [string]$StackName = 'rs-events',
  [string]$Region,
  [string]$Profile,
  [string]$ExistingBucketName = '',
  [string]$EventsObjectKey = 'events/events.json',
  [string]$ScheduleExpression = 'cron(0 3 * * ? *)',
  [ValidateSet('ENABLED', 'DISABLED')]
  [string]$ScheduleState = 'ENABLED',
  [int]$CommunityId = 9,
  [string]$EventsApiBaseUrl = 'https://wearecommunity.io',
  [ValidateSet('true', 'false')]
  [string]$IncludePastEvents = 'false',
  [string]$CacheControl = 'public, max-age=3600, stale-if-error=86400',
  [ValidateSet('arm64', 'x86_64')]
  [string]$Architecture = 'arm64',
  [int]$MemorySize = 512,
  [int]$TimeoutSeconds = 300,
  [int]$LogRetentionDays = 30,
  [switch]$Guided
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$env:PATH = "$(Join-Path $projectRoot 'node_modules\.bin')$([IO.Path]::PathSeparator)$env:PATH"

Push-Location $projectRoot

try {

foreach ($command in @('aws', 'sam')) {
  if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
    throw "Required command '$command' was not found. Install AWS CLI and AWS SAM CLI."
  }
}

$awsArguments = @()
$samArguments = @()

if ($Profile) {
  $awsArguments += @('--profile', $Profile)
  $samArguments += @('--profile', $Profile)
}

if ($Region) {
  $awsArguments += @('--region', $Region)
  $samArguments += @('--region', $Region)
}

Write-Host 'Checking AWS credentials...'
& aws sts get-caller-identity @awsArguments | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw 'AWS credentials are unavailable or do not permit sts:GetCallerIdentity.'
}

Write-Host 'Building Lambda package...'
& sam build
if ($LASTEXITCODE -ne 0) {
  throw 'SAM build failed.'
}

$parameterOverrides = @(
  "EventsObjectKey=$EventsObjectKey",
  "ScheduleExpression=$ScheduleExpression",
  "ScheduleState=$ScheduleState",
  "CommunityId=$CommunityId",
  "EventsApiBaseUrl=$EventsApiBaseUrl",
  "IncludePastEvents=$IncludePastEvents",
  "CacheControl=$CacheControl",
  "Architecture=$Architecture",
  "MemorySize=$MemorySize",
  "TimeoutSeconds=$TimeoutSeconds",
  "LogRetentionDays=$LogRetentionDays"
)

if ($ExistingBucketName) {
  $parameterOverrides += "ExistingBucketName=$ExistingBucketName"
}

$deployArguments = @(
  'deploy',
  '--stack-name', $StackName,
  '--capabilities', 'CAPABILITY_IAM',
  '--resolve-s3',
  '--no-fail-on-empty-changeset',
  '--parameter-overrides'
) + $parameterOverrides + $samArguments

if ($Guided) {
  $deployArguments += '--guided'
}

Write-Host "Deploying stack '$StackName'..."
& sam @deployArguments
if ($LASTEXITCODE -ne 0) {
  throw 'SAM deployment failed.'
}

Write-Host 'Deployment complete. Stack outputs:'
& aws cloudformation describe-stacks `
  --stack-name $StackName `
  --query 'Stacks[0].Outputs[*].[OutputKey,OutputValue]' `
  --output table `
  @awsArguments
} finally {
  Pop-Location
}