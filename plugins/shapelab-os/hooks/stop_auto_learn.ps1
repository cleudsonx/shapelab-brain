$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
$ErrorActionPreference = 'Stop'

try {
    $raw = [Console]::In.ReadToEnd()
    if ([string]::IsNullOrWhiteSpace($raw)) {
        Write-Output '{"decision":"allow"}'
        exit 0
    }
    $inputObj = $raw | ConvertFrom-Json

    $continuationActive = $false
    if ($inputObj.PSObject.Properties['continuationActive']) {
        $continuationActive = [bool]$inputObj.continuationActive
    }
    $terminationReason = if ($inputObj.PSObject.Properties['terminationReason']) { [string]$inputObj.terminationReason } else { "" }
    $fullyIdle = $true
    if ($inputObj.PSObject.Properties['fullyIdle']) {
        $fullyIdle = [bool]$inputObj.fullyIdle
    }

    # Trava estrita anti-loop infinito
    if ($continuationActive -or ($terminationReason -ne "NO_TOOL_CALL") -or (-not $fullyIdle)) {
        Write-Output '{"decision":"allow"}'
        exit 0
    }

    $convId = if ($inputObj.PSObject.Properties['conversationId'] -and $inputObj.conversationId) { [string]$inputObj.conversationId } else { "default" }
    $convSafe = ($convId -replace '[^a-zA-Z0-9_-]', '_')
    $stateDir = if ($env:PLUGIN_DATA) { $env:PLUGIN_DATA } else { Join-Path $env:TEMP "shapelab-os-hooks" }
    $markerPath = Join-Path $stateDir ("pending_" + $convSafe + ".json")

    if (Test-Path $markerPath) {
        Remove-Item -Path $markerPath -Force -ErrorAction SilentlyContinue
        $reason = "[ShapeLab OS Auto-Learn] Foi detectada uma atualizacao de versao ou commit nesta tarefa. Acione brevemente a skill brain-self-learning (ou shapelab-brain-curator em flash): avalie se esta entrega gerou licao reutilizavel (>=2 produtos), melhoria de skill ou atualizacao em PRODUCT_MATRIX.md para o .shapelab. Caso seja especifico do dominio local, apenas declare em 1 linha que foi avaliado e conclua."
        $out = @{
            decision = "continue"
            reason   = $reason
        } | ConvertTo-Json -Compress
        Write-Output $out
        exit 0
    }

    Write-Output '{"decision":"allow"}'
} catch {
    Write-Output '{"decision":"allow"}'
}
exit 0
