<#
.SYNOPSIS
  Espelha cockpit_app.html e publica o Cloudflare Worker shapelab-cockpit-edge fora do OneDrive (LL-029).
#>
param(
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$SourceHtml = Join-Path $RepoRoot "scripts\cockpit_app.html"

$Targets = @(
  (Join-Path $RepoRoot "plugins\shapelab-os\mcp\cockpit_app.html"),
  (Join-Path $RepoRoot "infra\cockpit-edge\public\index.html")
)

foreach ($dst in $Targets) {
  Copy-Item -Path $SourceHtml -Destination $dst -Force
  Write-Host "[Mirror] Copiado para $dst"
}

Write-Host "[Test] Executando testes do Cockpit Edge..."
Push-Location $RepoRoot
try {
  node --test infra/cockpit-edge/tests/*.test.mjs
  if ($LASTEXITCODE -ne 0) { throw "Falha nos testes de infra/cockpit-edge" }
} finally {
  Pop-Location
}

if ($DryRun) {
  Write-Host "[DryRun] Espelhamento e testes concluídos sem deploy."
  exit 0
}

$StageDir = Join-Path $env:TEMP "wrangler-cockpit"
if (Test-Path $StageDir) {
  Remove-Item -Path $StageDir -Recurse -Force
}
New-Item -ItemType Directory -Path $StageDir | Out-Null

$EdgeSrc = Join-Path $RepoRoot "infra\cockpit-edge"
Copy-Item -Path (Join-Path $EdgeSrc "*") -Destination $StageDir -Recurse -Force

Push-Location $StageDir
try {
  Write-Host "[Deploy] Publicando shapelab-cockpit-edge via Wrangler (fora do OneDrive)..."
  npx wrangler deploy
  if ($LASTEXITCODE -ne 0) { throw "Falha no wrangler deploy" }
} finally {
  Pop-Location
}
