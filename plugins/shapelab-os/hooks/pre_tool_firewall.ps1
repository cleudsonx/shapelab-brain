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
    $toolName = if ($inputObj.PSObject.Properties['toolCall'] -and $inputObj.toolCall.PSObject.Properties['name']) { [string]$inputObj.toolCall.name } else { "" }
    $argsObj = if ($inputObj.PSObject.Properties['toolCall'] -and $inputObj.toolCall.PSObject.Properties['args']) { $inputObj.toolCall.args } else { $null }

    if ($toolName -eq "run_command" -and $argsObj -and $argsObj.PSObject.Properties['CommandLine']) {
        $cmd = [string]$argsObj.CommandLine
        if ($cmd -match '(?i)\b(DROP\s+(TABLE|SCHEMA|DATABASE|VIEW)|TRUNCATE\s+TABLE)\b') {
            $out = @{ decision = "deny"; reason = "[ShapeLab Firewall] Comando SQL destrutivo bloqueado (DROP/TRUNCATE). Confirme explicitamente com o fundador antes de executar." } | ConvertTo-Json -Compress
            Write-Output $out
            exit 0
        }
        if ($cmd -match '(?i)\bDELETE\s+FROM\s+[a-zA-Z0-9_."`]+\s*(;|$)' -and $cmd -notmatch '(?i)\bWHERE\b') {
            $out = @{ decision = "deny"; reason = "[ShapeLab Firewall] DELETE FROM sem clausula WHERE bloqueado por seguranca." } | ConvertTo-Json -Compress
            Write-Output $out
            exit 0
        }
        if ($cmd -match '(?i)\bgit\s+push\b.*(--force|-f\b)' -or $cmd -match '(?i)\bgit\s+reset\s+--hard\b') {
            $out = @{ decision = "deny"; reason = "[ShapeLab Firewall] Operacao Git destrutiva (--force / reset --hard) bloqueada por seguranca." } | ConvertTo-Json -Compress
            Write-Output $out
            exit 0
        }
        # LL-029: evitar spawn do workerd/wrangler direto em pasta OneDrive sem temp dir fora do OneDrive
        $cwdStr = if ($inputObj.PSObject.Properties['cwd']) { [string]$inputObj.cwd } else { "" }
        if ($cwdStr -match 'OneDrive' -and $cmd -match '(?i)\bwrangler(\.cmd)?\s+(deploy|dev|d1)\b' -and $cmd -notmatch '(?i)wrangler-cli|TEMP|TMP') {
            $out = @{ decision = "deny"; reason = "[ShapeLab Firewall LL-029] Execute wrangler fora do OneDrive (ex: %TEMP%\wrangler-cli) para evitar falha de spawn do workerd no Windows." } | ConvertTo-Json -Compress
            Write-Output $out
            exit 0
        }
    }

    if ($toolName -in @("write_file", "edit_file") -and $argsObj) {
        $targetPath = if ($argsObj.PSObject.Properties['Path']) { [string]$argsObj.Path } else { "" }
        $bodyText = ""
        if ($argsObj.PSObject.Properties['Content']) { $bodyText += [string]$argsObj.Content }
        if ($argsObj.PSObject.Properties['Replacement']) { $bodyText += [string]$argsObj.Replacement }

        if ($targetPath -notmatch '\.(md|txt)$' -and $targetPath -notmatch 'test_|_test\.|\.test\.' -and $bodyText) {
            if ($bodyText -match '(sk_live_[0-9A-Za-z]{16,}|AIza[0-9A-Za-z_-]{35}|\$aact_prod_[0-9A-Za-z_]{16,}|gh[pous]_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{22,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)') {
                $out = @{ decision = "deny"; reason = "[ShapeLab Firewall] Segredo, token GitHub/Cloud ou chave privada literal detectada no codigo. Use variaveis de ambiente (.env / Secrets)." } | ConvertTo-Json -Compress
                Write-Output $out
                exit 0
            }

            if ($targetPath -match 'Smart-EV-Hub' -and $targetPath -match '\.(py|dart)$' -and $targetPath -notmatch 'can_safety_guard\.dart|check_guardrails\.py|test_') {
                if ($bodyText -match '\b(0x11|0x14|0x27|0x2E|0x2F|0x31|0x34|0x36|0x37|0x04)\b') {
                    $out = @{ decision = "deny"; reason = "[ShapeLab Firewall] Violacao Read-Only CAN Bus no Smart-EV-Hub: comando proibido de escrita/reset detectado." } | ConvertTo-Json -Compress
                    Write-Output $out
                    exit 0
                }
            }
        }
    }

    Write-Output '{"decision":"allow"}'
} catch {
    Write-Output '{"decision":"allow"}'
}
exit 0
