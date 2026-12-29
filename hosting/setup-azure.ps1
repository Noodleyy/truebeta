# Run once by the owner: creates the Azure apps of the previews and of proto and stores their
# deployment tokens on this PC (docs/development.md). Safe to run again. It prints no token.
$ErrorActionPreference = 'Stop'

$newApps = [ordered]@{
  preview1 = 'truebeta-preview1'
  preview2 = 'truebeta-preview2'
  preview3 = 'truebeta-preview3'
  proto    = 'truebeta-proto'
}

function Confirm-Step($question) { (Read-Host "$question [y/N]") -match '^\s*y' }

# Runs `az`, which does not stop the script by itself when it fails.
function Invoke-Az {
  $output = & az @args
  if ($LASTEXITCODE -ne 0) { throw "az $($args -join ' ') failed." }
  $output
}

function Get-Apps {
  $parsed = (Invoke-Az staticwebapp list --output json | Out-String) | ConvertFrom-Json
  @($parsed)
}

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
  if (-not (Confirm-Step 'The Azure CLI is missing. Install it with winget?')) { return }
  winget install --exact --id Microsoft.AzureCLI
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' +
    [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    throw 'az is still not found. Open a new terminal and run this script again.'
  }
}

# Lists the accounts signed in to, without an error when there is none.
# No JMESPath with parentheses: `az` is a batch file, which they would break.
$accounts = (Invoke-Az account list --output json | Out-String) | ConvertFrom-Json
if (@($accounts).Count -eq 0) {
  Write-Host 'Sign in to Azure.'
  Invoke-Az login --output none
}
$subscription = Invoke-Az account show --query name --output tsv
Write-Host "Subscription: $subscription"

# The dev app is the one that this script does not create.
$apps = Get-Apps
$others = @($apps | Where-Object { $newApps.Values -notcontains $_.name })
if ($others.Count -eq 0) {
  throw 'No dev app in this subscription. Pick another with: az account set --subscription <name>'
}
$dev = $others[0]
if ($others.Count -gt 1) {
  for ($i = 0; $i -lt $others.Count; $i++) {
    Write-Host "  $($i + 1). $($others[$i].name) ($($others[$i].resourceGroup))"
  }
  $choice = (Read-Host 'Which one is the dev app? Number') -as [int]
  if ($choice -lt 1 -or $choice -gt $others.Count) { throw 'No such number.' }
  $dev = $others[$choice - 1]
}
$group = $dev.resourceGroup
if (-not (Confirm-Step "Dev app '$($dev.name)'. Create what is missing in resource group '$group'?")) {
  return
}

foreach ($name in $newApps.Values) {
  if ($apps | Where-Object { $_.name -eq $name -and $_.resourceGroup -eq $group }) {
    Write-Host "$name exists."
  } else {
    Write-Host "Creating $name."
    # Without --source the app is not tied to a repository.
    # The dev app's region: Azure can refuse new apps in a region, as it did in West Europe.
    Invoke-Az staticwebapp create --name $name --resource-group $group --location $dev.location `
      --sku Free --output none
  }
}

foreach ($address in $newApps.Keys) {
  $token = Invoke-Az staticwebapp secrets list --name $newApps[$address] --resource-group $group `
    --query properties.apiKey --output tsv
  if (-not $token) { throw "Azure gave no token for $($newApps[$address])." }
  $variable = "AZURE_SWA_TOKEN_$($address.ToUpper())"
  [Environment]::SetEnvironmentVariable($variable, $token, 'User')
  Write-Host "Stored $variable."
}

$devTokens = @('AZURE_STATIC_WEB_APPS_API_TOKEN', 'SWA_CLI_DEPLOYMENT_TOKEN' |
    Where-Object { [Environment]::GetEnvironmentVariable($_, 'User') })
if ($devTokens -and (Confirm-Step "Remove the dev token from this PC ($($devTokens -join ', '))?")) {
  foreach ($variable in $devTokens) {
    [Environment]::SetEnvironmentVariable($variable, $null, 'User')
    Write-Host "Removed $variable."
  }
}

Write-Host "`nDNS records (CNAME). Then add each name as a custom domain of its app:"
$apps = Get-Apps
$sites = [ordered]@{ dev = $dev.name }
foreach ($address in $newApps.Keys) { $sites[$address] = $newApps[$address] }
foreach ($address in $sites.Keys) {
  $app = $apps | Where-Object { $_.name -eq $sites[$address] -and $_.resourceGroup -eq $group }
  Write-Host "  $address.truebeta.noodleyy.dev -> $($app.defaultHostname)  ($($sites[$address]))"
}
Write-Host "`nOpen a new terminal before deploying, so that it sees the new variables."
