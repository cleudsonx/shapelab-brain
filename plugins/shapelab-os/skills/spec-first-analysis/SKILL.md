---
name: spec-first-analysis
description: Conduz uma varredura 360º de impacto, levantamento de dependências e plano de execução antes de qualquer alteração de código.
---

# Levantamento e Análise de Impacto Spec-First

Use esta skill sempre que o usuário solicitar levantamento, análise de migração, refatoração estrutural ou diagnóstico antes da escrita de código.

## Roteiro de Análise

1. **Varredura de Superfície e Referências:**
   - Mapear todas as ocorrências de nomes de domínio, rotas, variáveis de ambiente, schemas e chamadas externas afetadas.
2. **Avaliação de Risco de Quebra:**
   - Identificar possíveis quebras de continuidade de serviço: webhooks pendentes, links externos em circulação (QR Codes, e-mails), chaves de cache e tokens de autenticação.
3. **Plano de Transição em Duas Fases:**
   - **Fase 1 (Suporte Dual):** Convivência de ambos os contratos ou redirecionamentos transparentes.
   - **Fase 2 (Corte Definitivo):** Janela de maturação antes do desligamento do contrato legado.
4. **Matriz de Definições em Aberto:**
   - Apresentar de forma concisa e numerada as decisões de negócio ou infraestrutura que dependem do aval do usuário.
