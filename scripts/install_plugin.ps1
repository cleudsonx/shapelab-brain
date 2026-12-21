param (
    [ValidateSet("install", "export")]
    [string]$Mode = "install",
    [string]$PluginTarget = (Join-Path $env:USERPROFILE ".gemini\config\plugins\shapelab-os")
)

$ErrorActionPreference = "Stop"
$BrainRoot = Split-Path -Parent $PSScriptRoot
$RepoPluginDir = Join-Path $BrainRoot "plugins\shapelab-os"

function Copy-TreeClean {
    param(
        [string]$Source,
        [string]$Destination
    )
    if (-not (Test-Path $Source)) {
        throw "Diretório de origem não encontrado: $Source"
    }
    New-Item -ItemType Directory -Force -Path $Destination | Out-Null
    $files = Get-ChildItem -Path $Source -Recurse -File | Where-Object {
        $_.FullName -notmatch "\\(node_modules|\.git|__pycache__)(\\|$)"
    }
    $count = 0
    foreach ($f in $files) {
        $rel = $f.FullName.Substring($Source.Length).TrimStart('\', '/')
        $destFile = Join-Path $Destination $rel
        $destDir = Split-Path -Parent $destFile
        if (-not (Test-Path $destDir)) {
            New-Item -ItemType Directory -Force -Path $destDir | Out-Null
        }
        Copy-Item -Force -Path $f.FullName -Destination $destFile
        $count++
    }
    return $count
}

if ($Mode -eq "export") {
    if (Test-Path $RepoPluginDir) {
        Remove-Item -Recurse -Force $RepoPluginDir
    }
    $exportedCount = Copy-TreeClean -Source $PluginTarget -Destination $RepoPluginDir

    $mcpCfgObj = [ordered]@{
        mcpServers = [ordered]@{
            "shapelab-brain" = [ordered]@{
                command = "node"
                args    = @("{{PLUGIN_ROOT}}\mcp\shapelab_brain_mcp.mjs")
                env     = [ordered]@{
                    SHAPELAB_BRAIN_ROOT = "{{BRAIN_ROOT}}"
                }
            }
        }
    }
    $mcpJson = $mcpCfgObj | ConvertTo-Json -Depth 6
    [System.IO.File]::WriteAllText((Join-Path $RepoPluginDir "mcp_config.json"), $mcpJson + "`n", (New-Object System.Text.UTF8Encoding($false)))

    Write-Host "[OK] Exportado plugin local ($exportedCount arquivos) para $RepoPluginDir com mcp_config.json portável." -ForegroundColor Green
    exit 0
}

# Mode -eq "install"
if (-not (Test-Path $RepoPluginDir)) {
    throw "Plugin canônico não encontrado em $RepoPluginDir"
}

$installedCount = Copy-TreeClean -Source $RepoPluginDir -Destination $PluginTarget

# Garantir espelhamento canônico de scripts/ (SSOT: cockpit_app.html, ci_preflight_check.mjs, shapelab_brain_mcp.mjs e tools/)
$canonHtml = Join-Path $BrainRoot "scripts\cockpit_app.html"
$canonPreflight = Join-Path $BrainRoot "scripts\ci_preflight_check.mjs"
$canonMcp = Join-Path $BrainRoot "scripts\shapelab_brain_mcp.mjs"
$canonTools = Join-Path $BrainRoot "scripts\tools"
if (Test-Path $canonHtml) {
    Copy-Item -Force -Path $canonHtml -Destination (Join-Path $PluginTarget "mcp\cockpit_app.html")
}
if (Test-Path $canonPreflight) {
    Copy-Item -Force -Path $canonPreflight -Destination (Join-Path $PluginTarget "mcp\ci_preflight_check.mjs")
}
if (Test-Path $canonMcp) {
    Copy-Item -Force -Path $canonMcp -Destination (Join-Path $PluginTarget "mcp\shapelab_brain_mcp.mjs")
}
if (Test-Path $canonTools) {
    Copy-TreeClean -Source $canonTools -Destination (Join-Path $PluginTarget "mcp\tools") | Out-Null
}

# Materializar mcp_config.json com caminhos reais da máquina atual
$tplPath = Join-Path $RepoPluginDir "mcp_config.json"
$tplRaw = [System.IO.File]::ReadAllText($tplPath, (New-Object System.Text.UTF8Encoding($false)))
$escPlugin = $PluginTarget.Replace("\", "\\")
$escBrain = $BrainRoot.Replace("\", "\\")
$materialized = $tplRaw.Replace("{{PLUGIN_ROOT}}", $escPlugin).Replace("{{BRAIN_ROOT}}", $escBrain)
[System.IO.File]::WriteAllText((Join-Path $PluginTarget "mcp_config.json"), $materialized, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "[OK] Plugin ShapeLab OS instalado/atualizado ($installedCount arquivos) em $PluginTarget." -ForegroundColor Green
Write-Host "[INFO] SHAPELAB_BRAIN_ROOT configurado para: $BrainRoot" -ForegroundColor Cyan
