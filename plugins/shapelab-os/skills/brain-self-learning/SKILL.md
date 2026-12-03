---
name: brain-self-learning
description: >-
  Procedimento de auto-melhoria contínua do shapelab-brain a cada alteração relevante ou bump de versão nos produtos.
  Avalia git diff com Rubrica 0-10, deduplica lições, atualiza PRODUCT_MATRIX.md e versiona o Brain via SemVer.
---

# Auto-Aprendizado Contínuo do ShapeLab Brain

Use esta skill sempre que concluir uma release/versão, resolver um bug complexo ou quando o hook `Stop` (`[ShapeLab OS Auto-Learn]`) solicitar reflexão pós-commit/versão.

## Passos Objetivos

1. **Capturar o Delta:**
   - Verifique `git status --short` e `git log -1 --stat` (ou `git diff`) no produto atual.
   - Ignore ajustes cosméticos triviais ou regras estritas de domínio único.

2. **Aplicar a Rubrica de Generalização (Score 0–10 | Mínimo 7):**
   - **Multi-Produto (`0–4`):** Aplicável a `>= 2` produtos ou novos MVPs?
   - **Segurança / FinOps / Resiliência (`0–3`):** Previne falha real ou reduz custo operacional?
   - **Agnosticismo (`0–3`):** Zero segredos, zero credenciais e código facilmente parametrizável?

3. **Atualizar o `.shapelab` (quando Score >= 7):**
   - **Lição / Armadilha:** adicione o próximo `LL-NNN` em `.shapelab/memory/LESSONS_LEARNED.md`.
   - **Adoção de Skill em Produto:** atualize o status em `.shapelab/memory/PRODUCT_MATRIX.md`.
   - **Nova Capacidade / Padrão:** crie ou evolua o arquivo em `.shapelab/skills/` seguindo `templates/skill_template.md`.
   - **Bump SemVer Obrigatório:** atualize `.shapelab/VERSION` (`PATCH`, `MINOR` ou `MAJOR`) e adicione a seção `## [X.Y.Z]` em `.shapelab/CHANGELOG.md` (exigido pelo `release.yml` e pelo `brain_sync.ps1`).

4. **Fechar o Loop:**
   - Execute (ou proponha ao usuário) `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\brain_sync.ps1 -Mode contribute -Message "brain: <tipo>: <resumo>"`.
