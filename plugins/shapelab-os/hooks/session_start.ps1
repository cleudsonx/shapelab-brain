$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
$ErrorActionPreference = 'Stop'

try {
    $raw = [Console]::In.ReadToEnd()
    if ([string]::IsNullOrWhiteSpace($raw)) {
        Write-Output '{}'
        exit 0
    }
    $inputObj = $raw | ConvertFrom-Json

    $cwd = $null
    if ($inputObj.PSObject.Properties['cwd'] -and -not [string]::IsNullOrWhiteSpace($inputObj.cwd)) {
        $cwd = [string]$inputObj.cwd
    } elseif ($inputObj.PSObject.Properties['workspacePaths'] -and $inputObj.workspacePaths.Count -gt 0) {
        $cwd = [string]$inputObj.workspacePaths[0]
    }

    if ([string]::IsNullOrWhiteSpace($cwd) -or -not (Test-Path $cwd)) {
        Write-Output '{}'
        exit 0
    }

    $pluginJsonPath = Join-Path (Split-Path $PSScriptRoot -Parent) "plugin.json"
    $pluginVer = "3.8.0"
    if (Test-Path $pluginJsonPath) {
        try {
            $pj = Get-Content -Path $pluginJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($pj.version) { $pluginVer = [string]$pj.version }
        } catch {}
    }

    $localBrainVerPath = Join-Path $cwd ".shapelab\VERSION"
    $brainRootEnv = if ($env:SHAPELAB_BRAIN_ROOT) { $env:SHAPELAB_BRAIN_ROOT } else { Join-Path $HOME "OneDrive\Documentos\PROJETOS 2026\shapelab-brain" }
    $centralBrainVerPath = Join-Path $brainRootEnv "VERSION"

    if (Test-Path $localBrainVerPath) {
        $localBrainVer = (Get-Content -Path $localBrainVerPath -Raw -Encoding UTF8).Trim()
        $syncNote = ""
        if (Test-Path $centralBrainVerPath) {
            $centralVer = (Get-Content -Path $centralBrainVerPath -Raw -Encoding UTF8).Trim()
            if ($centralVer -and $centralVer -ne $localBrainVer) {
                $syncNote = " Aviso: central shapelab-brain esta em v$centralVer (rode scripts/brain_sync.ps1 -Mode pull)."
            }
        }

        $prodVer = ""
        $pubspec = Join-Path $cwd "mobile\pubspec.yaml"
        $pkgJson = Join-Path $cwd "package.json"
        $pyproj = Join-Path $cwd "backend\pyproject.toml"
        if (Test-Path $pubspec) {
            $m = [regex]::Match((Get-Content $pubspec -Raw -Encoding UTF8), '(?m)^version:\s*([^\s\r\n]+)')
            if ($m.Success) { $prodVer = " | Produto v$($m.Groups[1].Value)" }
        } elseif (Test-Path $pkgJson) {
            try {
                $pkg = Get-Content $pkgJson -Raw -Encoding UTF8 | ConvertFrom-Json
                if ($pkg.version) { $prodVer = " | Produto v$($pkg.version)" }
            } catch {}
        } elseif (Test-Path $pyproj) {
            $m = [regex]::Match((Get-Content $pyproj -Raw -Encoding UTF8), '(?m)^version\s*=\s*"([^"]+)"')
            if ($m.Success) { $prodVer = " | Produto v$($m.Groups[1].Value)" }
        }

        $msg = "[ShapeLab OS v$pluginVer] Brain ativo (.shapelab v$localBrainVer$prodVer).$syncNote Consulte .shapelab/INDEX.md sob demanda. Auto-aprendizado por versao/commit habilitado."
        $out = @{
            injectSteps = @(
                @{
                    systemMessage = @{
                        systemMessage = $msg
                    }
                }
            )
        } | ConvertTo-Json -Depth 5 -Compress
        Write-Output $out
        exit 0
    }

    if ((Split-Path $cwd -Leaf) -eq "shapelab-brain" -and (Test-Path (Join-Path $cwd "INDEX.md"))) {
        $bVer = if (Test-Path (Join-Path $cwd "VERSION")) { (Get-Content (Join-Path $cwd "VERSION") -Raw -Encoding UTF8).Trim() } else { "dev" }
        $out = @{
            injectSteps = @(
                @{
                    systemMessage = @{
                        systemMessage = "[ShapeLab OS v$pluginVer] Workspace central shapelab-brain v$bVer ativo. Lembre-se de atualizar VERSION e CHANGELOG.md em mudancas governadas."
                    }
                }
            )
        } | ConvertTo-Json -Depth 5 -Compress
        Write-Output $out
        exit 0
    }

    Write-Output '{}'
} catch {
    Write-Output '{}'
}
exit 0
