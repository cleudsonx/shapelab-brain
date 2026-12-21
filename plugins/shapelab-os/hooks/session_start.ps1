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
    $pluginVer = "3.10.0"
    if (Test-Path $pluginJsonPath) {
        try {
            $pj = Get-Content -Path $pluginJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($pj.version) { $pluginVer = [string]$pj.version }
        } catch {}
    }

    $localBrainVerPath = Join-Path $cwd ".shapelab\VERSION"
    $brainRootEnv = if ($env:SHAPELAB_BRAIN_ROOT) { $env:SHAPELAB_BRAIN_ROOT } else { Join-Path $HOME "OneDrive\Documentos\PROJETOS 2026\shapelab-brain" }
    $centralBrainVerPath = Join-Path $brainRootEnv "VERSION"
    $centralPluginJsonPath = Join-Path $brainRootEnv "plugins\shapelab-os\plugin.json"

    $pluginUpdateNote = ""
    if (Test-Path $centralPluginJsonPath) {
        try {
            $cpj = Get-Content -Path $centralPluginJsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($cpj.version -and ([string]$cpj.version -ne $pluginVer)) {
                $pluginUpdateNote = " Plugin shapelab-os central esta em v$($cpj.version) (rode scripts/install_plugin.ps1 -Mode install)."
            }
        } catch {}
    }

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
        $pubspecRoot = Join-Path $cwd "pubspec.yaml"
        $pubspecMob = Join-Path $cwd "mobile\pubspec.yaml"
        $pkgWeb = Join-Path $cwd "apps\web\package.json"
        $pkgJson = Join-Path $cwd "package.json"
        $pyproj = Join-Path $cwd "backend\pyproject.toml"
        $verPy = Join-Path $cwd "backend\version.py"

        if (Test-Path $pubspecMob) {
            $m = [regex]::Match((Get-Content $pubspecMob -Raw -Encoding UTF8), '(?m)^version:\s*([^\s\r\n]+)')
            if ($m.Success) { $prodVer = " | Produto v$($m.Groups[1].Value)" }
        } elseif (Test-Path $pubspecRoot) {
            $m = [regex]::Match((Get-Content $pubspecRoot -Raw -Encoding UTF8), '(?m)^version:\s*([^\s\r\n]+)')
            if ($m.Success) { $prodVer = " | Produto v$($m.Groups[1].Value)" }
        } elseif (Test-Path $pkgWeb) {
            try {
                $pkg = Get-Content $pkgWeb -Raw -Encoding UTF8 | ConvertFrom-Json
                if ($pkg.version) { $prodVer = " | Produto v$($pkg.version)" }
            } catch {}
        } elseif (Test-Path $pkgJson) {
            try {
                $pkg = Get-Content $pkgJson -Raw -Encoding UTF8 | ConvertFrom-Json
                if ($pkg.version) { $prodVer = " | Produto v$($pkg.version)" }
            } catch {}
        } elseif (Test-Path $pyproj) {
            $m = [regex]::Match((Get-Content $pyproj -Raw -Encoding UTF8), '(?m)^version\s*=\s*"([^"]+)"')
            if ($m.Success) { $prodVer = " | Produto v$($m.Groups[1].Value)" }
        } elseif (Test-Path $verPy) {
            $m = [regex]::Match((Get-Content $verPy -Raw -Encoding UTF8), "__version__\s*=\s*['`"]([^'`"]+)['`"]")
            if ($m.Success) { $prodVer = " | Produto v$($m.Groups[1].Value)" }
        }

        $pulseNote = ""
        $pulsePath = Join-Path $cwd ".shapelab\.shapelab_pulse.json"
        if (Test-Path $pulsePath) {
            try {
                $pulse = Get-Content -Path $pulsePath -Raw -Encoding UTF8 | ConvertFrom-Json
                if ($pulse.alertsCount -and [int]$pulse.alertsCount -gt 0) {
                    $topMsg = ""
                    if ($pulse.alerts -and $pulse.alerts.Count -gt 0 -and $pulse.alerts[0].message) {
                        $topMsg = " Ex.: $($pulse.alerts[0].message)"
                    }
                    $pulseNote = " Pulse: $($pulse.alertsCount) alerta(s) pendente(s) (cobertura $($pulse.coveragePct)%).$topMsg"
                }
            } catch {}
        }

        $msg = "[ShapeLab OS v$pluginVer] Brain ativo (.shapelab v$localBrainVer$prodVer).$syncNote$pluginUpdateNote$pulseNote Consulte .shapelab/INDEX.md sob demanda. Auto-aprendizado por versao/commit habilitado."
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
        $msg = "[ShapeLab OS v$pluginVer] Workspace Central shapelab-brain (v$bVer).$pluginUpdateNote Padroes universais, FinOps e Squad ativos."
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

    Write-Output '{}'
} catch {
    Write-Output '{}'
}
exit 0
