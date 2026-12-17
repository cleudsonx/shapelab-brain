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

    if ($inputObj.PSObject.Properties['error'] -and -not [string]::IsNullOrWhiteSpace([string]$inputObj.error)) {
        Write-Output '{}'
        exit 0
    }

    $convId = if ($inputObj.PSObject.Properties['conversationId'] -and $inputObj.conversationId) { [string]$inputObj.conversationId } else { "default" }
    $convSafe = ($convId -replace '[^a-zA-Z0-9_-]', '_')
    $cwd = if ($inputObj.PSObject.Properties['cwd'] -and $inputObj.cwd) { [string]$inputObj.cwd } else { "" }

    $toolName = ""
    $argsJson = ""
    if ($inputObj.PSObject.Properties['toolCall'] -and $inputObj.toolCall) {
        if ($inputObj.toolCall.PSObject.Properties['name']) { $toolName = [string]$inputObj.toolCall.name }
        if ($inputObj.toolCall.PSObject.Properties['args'] -and $inputObj.toolCall.args) {
            $argsJson = ($inputObj.toolCall.args | ConvertTo-Json -Depth 6 -Compress)
        }
    }

    if ($cwd -match 'shapelab-brain' -or $argsJson -match '\.shapelab' -or $argsJson -match 'shapelab-brain') {
        Write-Output '{}'
        exit 0
    }

    $trigger = ""
    if ($toolName -eq "run_command") {
        if ($argsJson -match 'git\s+commit|update_version\.dart|scripts[/\\]version\.(py|mjs)') {
            if ($argsJson -notmatch 'brain_sync\.ps1') {
                $trigger = "command:$toolName"
            }
        }
    } elseif ($toolName -in @("write_file", "edit_file")) {
        if ($argsJson -match 'pubspec\.yaml|package\.json|pyproject\.toml|app_changelog\.dart|version\.json|app_config\.dart|wrangler\.jsonc|migrations[/\\].+\.sql') {
            $trigger = "file:$toolName"
        }
    }

    if (-not [string]::IsNullOrWhiteSpace($trigger)) {
        $deltaPath = ""
        if ($cwd) {
            foreach ($cand in @("mobile\build\release_delta.json", "build\release_delta.json")) {
                $fullCand = Join-Path $cwd $cand
                if (Test-Path $fullCand) { $deltaPath = $fullCand; break }
            }
        }
        $stateDir = if ($env:PLUGIN_DATA) { $env:PLUGIN_DATA } else { Join-Path $env:TEMP "shapelab-os-hooks" }
        if (-not (Test-Path $stateDir)) { New-Item -ItemType Directory -Force -Path $stateDir | Out-Null }
        $markerPath = Join-Path $stateDir ("pending_" + $convSafe + ".json")
        $marker = @{
            trigger   = $trigger
            cwd       = $cwd
            deltaPath = $deltaPath
            timestamp = (Get-Date).ToUniversalTime().ToString("o")
        } | ConvertTo-Json -Compress
        [System.IO.File]::WriteAllText($markerPath, $marker, [System.Text.UTF8Encoding]::new($false))
    }

    Write-Output '{}'
} catch {
    Write-Output '{}'
}
exit 0
