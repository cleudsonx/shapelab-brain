import fs from "node:fs";

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function allow() {
  process.stdout.write('{"decision":"allow"}');
  process.exit(0);
}

function deny(reason) {
  process.stdout.write(JSON.stringify({ decision: "deny", reason }));
  process.exit(0);
}

const SECRET_RE =
  /(sk_live_[0-9A-Za-z]{16,}|AIza[0-9A-Za-z_-]{35}|\$aact_prod_[0-9A-Za-z_]{16,}|gh[pous]_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{22,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)/;
const CAN_WRITE_RE = /\b(0x11|0x14|0x27|0x2E|0x2F|0x31|0x34|0x36|0x37|0x04)\b/;

try {
  const raw = readStdin();
  if (!raw.trim()) allow();
  const inputObj = JSON.parse(raw);
  const toolName = String(inputObj?.toolCall?.name || "");
  const argsObj = inputObj?.toolCall?.args || null;

  if (toolName === "run_command" && typeof argsObj?.CommandLine === "string") {
    const cmd = argsObj.CommandLine;
    if (/\b(DROP\s+(TABLE|SCHEMA|DATABASE|VIEW)|TRUNCATE\s+TABLE)\b/i.test(cmd)) {
      deny("[ShapeLab Firewall] Comando SQL destrutivo bloqueado (DROP/TRUNCATE). Confirme explicitamente com o fundador antes de executar.");
    }
    if (/\bDELETE\s+FROM\s+[a-zA-Z0-9_."`]+\s*(;|$)/i.test(cmd) && !/\bWHERE\b/i.test(cmd)) {
      deny("[ShapeLab Firewall] DELETE FROM sem clausula WHERE bloqueado por seguranca.");
    }
    if (/\bgit\s+push\b.*(--force|-f\b)/i.test(cmd) || /\bgit\s+reset\s+--hard\b/i.test(cmd)) {
      deny("[ShapeLab Firewall] Operacao Git destrutiva (--force / reset --hard) bloqueada por seguranca.");
    }
    const cwdStr = String(inputObj?.cwd || "");
    if (
      /OneDrive/i.test(cwdStr) &&
      /\bwrangler(\.cmd)?\s+(deploy|dev|d1)\b/i.test(cmd) &&
      !/wrangler-cli|TEMP|TMP/i.test(cmd)
    ) {
      deny("[ShapeLab Firewall LL-029] Execute wrangler fora do OneDrive (ex: %TEMP%\\wrangler-cli) para evitar falha de spawn do workerd no Windows.");
    }
  }

  if ((toolName === "write_file" || toolName === "edit_file") && argsObj) {
    const targetPath = String(argsObj.Path || "");
    const bodyText = String(argsObj.Content || "") + String(argsObj.Replacement || "");
    if (!/\.(md|txt)$/i.test(targetPath) && !/test_|_test\.|\.test\./i.test(targetPath) && bodyText) {
      if (SECRET_RE.test(bodyText)) {
        deny("[ShapeLab Firewall] Segredo, token GitHub/Cloud ou chave privada literal detectada no codigo. Use variaveis de ambiente (.env / Secrets).");
      }
      if (
        /Smart-EV-Hub/i.test(targetPath) &&
        /\.(py|dart)$/i.test(targetPath) &&
        !/can_safety_guard\.dart|check_guardrails\.py|test_/i.test(targetPath) &&
        CAN_WRITE_RE.test(bodyText)
      ) {
        deny("[ShapeLab Firewall] Violacao Read-Only CAN Bus no Smart-EV-Hub: comando proibido de escrita/reset detectado.");
      }
    }
  }

  allow();
} catch {
  allow();
}
