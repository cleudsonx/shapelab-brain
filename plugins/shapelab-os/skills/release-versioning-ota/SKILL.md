---
name: release-versioning-ota
description: >-
  Executa e valida o ciclo completo de versionamento monotônico (YYYYMMDDNN) + OTA PWA no Flutter/Web
  ou SemVer+build.<run>.<sha> em backends Python/Node, conectando com o checklist de auto-aprendizado do Brain.
---

# Versionamento Monotônico, OTA PWA e Rastreabilidade SemVer

Use esta skill ao preparar um build/release ou atualizar a versão de qualquer produto ShapeLab.

## Checklist de Execução

1. **Apps Flutter / PWA (Padrão `B2B-personal-ia` / `.shapelab/skills/devops/versioning_and_ota_update.md`):**
   - Execute `dart run tool/update_version.dart` (com `--bump=patch|minor|major` ou `--notes="..."` quando aplicável).
   - Confirme sincronia entre `pubspec.yaml`, `lib/core/config/app_config.dart`, `lib/core/config/app_changelog.dart` (`targetRoles`), `web/version.json` e `web/index.html` (`APP_CURRENT_BUILD`).
   - Garanta `buildNumber` monotônico `YYYYMMDDNN` (10 dígitos, `< 2147483647`), `initAssetCacheGuard` ativo e `PwaUpdateWrapper` com anti-loop (`reset()` quando `serverBuild <= localBuild`).

2. **Backends & Monorepos (Padrão `ReformAI`):**
   - Atualize `package.json` ou `pyproject.toml` e valide `scripts/version.py --json` (`MAJOR.MINOR.PATCH+build.<run>.<sha>` e tag Docker com hífen).

3. **Reflexão Pós-Versão:**
   - Após o bump/commit de versão, avalie via `brain-self-learning` se alguma correção ou padrão desta release deve ser promovido para o `.shapelab`.
