---
name: ci-preflight
description: Executa validações estritas locais pré-commit e pré-push para garantir 100% de aprovação nas esteiras de integração contínua (GitHub Actions).
---

# Validação Pre-flight Universal da CI

Use esta skill antes de comitar e enviar alterações para a branch remota.

## Checklist Obrigatório

1. **Testes Unitários e de Integração:**
   - Execute a suíte de testes com todas as variáveis de mock e isolamento de banco/rede ativadas.
   - Nenhuma entrega é aceita com testes quebrados ou com skips não justificados.
2. **Análise Estática e Linter:**
   - Garanta zero erros impeditivos de linter e tipos.
3. **Status do Repositório Limpo:**
   - Certifique-se de que nenhum arquivo de scratch, credencial, dump ou arquivo temporário de log ficou solto no repositório.
4. **Verificação de Sincronia Remota:**
   - Verifique `git status` e `git log @{u}..HEAD` para validar os commits que serão enviados.
