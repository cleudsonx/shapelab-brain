---
name: token-finops-high-leverage
description: Estratégia oficial ShapeLab de consumo econômico de tokens (Gemini 4 Pro / Antigravity e Gemini API) preservando qualidade máxima de código, velocidade, assertividade, saúde da janela de contexto e capacidade de inovação.
---

# Token FinOps & Engenharia de Alta Alavancagem (Gemini 4 Pro)

Use esta skill para planejar e executar entregas com o **mínimo consumo de tokens** possível, aumentando simultaneamente a **assertividade, qualidade de código, velocidade e inovação**.

> **Princípio Central — Custo Quadrático $O(T^2)$:**
> Cada novo turno reenvia toda a janela de contexto acumulada. Quanto menor, mais limpa e mais focada for a janela, menos o pacote do **Gemini 4 Pro** é consumido e maior é a precisão do modelo.

---

## 1. Roteamento Assimétrico (*"Think with Pro, Grind with Flash"*)

- **Use Gemini 4 Pro** apenas onde o raciocínio profundo faz diferença: arquitetura Spec-First, escolha entre trade-offs inovadores, root-cause complexo, auditoria Red-Team (`shapelab-security-fintech` em `"pro"`/`"inherit"`).
- **Delegue o trabalho pesado em `"flash"`:**
  - `shapelab-spec-research` (`Model: "flash"`): levantamentos 360º multi-arquivo retornando no máximo 20–30 linhas de resumo + referências `arquivo#Linicio-Lfim`.
  - `shapelab-backend-qa` / `shapelab-mobile-ui` (`Model: "flash"`): implementação de código já especificado e execução isolada de testes.
  - `shapelab-brain-curator` (`Model: "flash"`): registro de aprendizados pós-commit/versão.
- **Modo Plan → Execute:** Conduza o desenho arquitetural na fase de planejamento e deixe passos mecânicos para o turno de execução.

---

## 2. Higiene da Janela de Contexto

1. **Higiene de Plugins/MCPs:** Desative plugins que não pertencem ao projeto atual para cortar custo fixo de cabeçalhos em cada turno.
2. **Busca Cirúrgica no Brain:** Use `brain_semantic_search` com `fullText: false` (padrão) e `topK: 3..5` antes de ler documentos inteiros.
3. **Locate Before Reading:** Localize linhas com `rg -n` / `Select-String` e leia com `read_file` apenas o trecho necessário (`StartLine`..`EndLine`, ~60–150 linhas). Nunca releia conteúdo inalterado.
4. **Compactação de Logs:** Rode testes com saída reduzida (`pytest -q --tb=short`, `flutter test --reporter compact`) ou filtre com `tail -n 30` / `Select-Object -Last 30`.
5. **Corte de Sessão & `/compact`:** Limite sessões a 1 entrega coesa. Use `/compact` quando a conversa alongar ou reinicie uma conversa nova com um briefing estruturado de 10 linhas.

---

## 3. Batching Radical & Inovação Sem Desperdício

- **Batching por Fase:** Agrupe todas as buscas/leituras em paralelo no mesmo turno; todas as edições em paralelo no turno seguinte; validações encadeadas em um único comando; e **corrija todos os erros antes de re-executar testes**.
- **Inovação Econômica:** Antes de implementar, compare 2–3 alternativas em uma tabela compacta (*Opção | Complexidade | Risco | Ganho*) para alinhar a decisão em 1 turno.
- **Reuso do `.shapelab`:** Nunca reinvente padrões já validados (JWS Split, Auth Anti-Takeover, Dual-Channel WhatsApp, OTA `YYYYMMDDNN`, House of Brands).
- **Inviolável:** Nunca pule testes adversariais, checagens RBAC/RLS ou `ci_preflight_check.mjs` sob pretexto de economizar tokens — regressões custam muito mais tokens depois.

---

## 4. Referência Completa
Consulte os templates de prompt Spec-First, padrões Gemini API (`Context Caching`, `response_schema`, `thinking_budget`, `Reserve-Execute-Release`) e a tabela completa de armadilhas em `skills/ai/token_finops_high_leverage.md` no `shapelab-brain`.
