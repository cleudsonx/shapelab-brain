# Metodologia Universal de Engenharia Orientada a Agentes (ShapeLab OS Squad & Brain)

Estas regras se aplicam universalmente a qualquer projeto aberto em que o plugin **ShapeLab OS** (`shapelab-os`) esteja ativo.

---

## 1. Protocolo Spec-First Gate
- Em qualquer demanda de mudança arquitetural, sanitização de dados, refatoração ou migração de infraestrutura, execute primeiro um levantamento profundo 360º.
- **NUNCA altere código** enquanto o escopo ou definições estiverem sob validação ou quando o usuário instruir explicitamente para não modificar arquivos.
- Aponte riscos de indisponibilidade, compatibilidade retroativa e estratégia de corte gradual.

---

## 2. Padrões de Robustez e Confiabilidade
- **Zero-Downtime:** Mudanças de chaves, URLs ou contratos de API devem adotar suporte dual com transição em duas fases antes do desligamento definitivo.
- **Graceful Degradation:** Sistemas críticos (mensageria, IA, pagamentos) devem possuir mecanismos automáticos de fallback quando o canal primário falhar.
- **Testes Adversariais (Stress & Concurrency):** Todo código crítico que manipule saldo, privilégios ou estado compartilhado deve ser testado contra condições de corrida (*race conditions*), requisições paralelas repetidas e adulteração de payload.
- **Zero-Trust & Fail-Closed em Acessos:** Ocultar links ou seções no frontend não constitui controle de acesso. Todo endpoint privado e tela interna deve validar sessão e papel (RBAC) no servidor antes de executar lógica ou devolver dados (negando com HTTP `401`/`403` por padrão, sem chaves estáticas ou senhas em código-fonte).
- **Proteção de Credenciais:** Senhas devem usar derivação lenta com salt CSPRNG (ex.: PBKDF2-HMAC-SHA256 / Argon2id), comparação em tempo constante e contenção contra força bruta.

---

## 3. Orquestração da Squad ShapeLab e Economia de Tokens
Para preservar a janela de contexto da conversa principal e otimizar o consumo de tokens, delegue tarefas extensas para os 5 subagentes da **Squad ShapeLab (`shapelab-os`)** usando o modelo mais adequado (`invoke_subagent`):
- 🔍 **`shapelab-spec-research`** (`Model: "flash"`): Varreduras *read-only* de múltiplos arquivos, mapeamento de rotas/domínios e análise de impacto Spec-First.
- 🛡️ **`shapelab-security-fintech`** (`Model: "pro"` ou `"inherit"`): Auditoria Red-Team de autenticação (`auth-anti-takeover`), RBAC/AAL2/RLS, blindagem financeira BCB 4893 e testes de concorrência.
- ⚙️ **`shapelab-backend-qa`** (`Model: "flash"` ou `"inherit"`): Implementação de serviços/webhooks de backend e execução isolada de suítes de testes Pytest (`ci-preflight`).
- 📱 **`shapelab-mobile-ui`** (`Model: "flash"` ou `"inherit"`): Evolução de widgets Flutter/Web, contraste Dual-Theme (Dark/Light) e execução de `flutter analyze` / `flutter test`.
- 🧠 **`shapelab-brain-curator`** (`Model: "flash"`): Curadoria pós-commit/versão (`brain-self-learning`), avaliação pela Rubrica 0–10, atualização de `PRODUCT_MATRIX.md` e evolução versionada do `.shapelab`.
- **Higiene de Plugins Globais:** Mantenha ativos apenas os plugins necessários ao domínio do projeto atual para evitar injeção desnecessária de cabeçalhos de skills em cada turno.

---

## 4. Higiene de Código e Verificação
- Deixe o repositório sempre limpo de arquivos temporários de scratch ao concluir a tarefa.
- Nunca considere uma entrega concluída sem rodar a suíte de testes locais e comprovar ausência de regressões.

---

## 5. Ciclo Contínuo de Auto-Aprendizado por Versão/Commit
- Sempre que um repositório produto possuir `.shapelab/INDEX.md`, consulte-o sob demanda e execute a reflexão da skill `brain-self-learning` (ou do subagente `shapelab-brain-curator`) após bumps de versão, commits relevantes ou correções complexas.
- Promova para `.shapelab/` apenas padrões com pontuação `>= 7/10` na Rubrica de Generalização, sempre incrementando `.shapelab/VERSION` + `.shapelab/CHANGELOG.md` e sincronizando via `scripts/brain_sync.ps1 -Mode contribute`.

---

## 6. Detecção Proativa de Melhorias & Modernização (Alerta + 1-Clique)
- Sempre que perceber ou encontrar melhorias, dívida técnica, gargalos de custo/performance ou oportunidades de modernização — seja de forma geral na plataforma/Brain ou em um produto específico do ShapeLab — **alerte proativamente** de forma objetiva (o quê, onde, impacto e benefício).
- Sempre que possível, **ofereça ou acione a atualização com 1-clique** usando as ferramentas disponíveis (`brain_auto_heal`, `brain_sync_all`, `brain_curator_radar`, `Auto-Heal (1-Clique)` / `Sync (1-Clique)` no Cockpit) ou preparando o patch pronto para aplicação imediata após aprovação rápida.
- Respeite sempre o protocolo **Spec-First Gate** (não aplique mudanças destrutivas ou fora de escopo silenciosamente), a identidade própria de cada produto e a suíte de verificação local antes de concluir.
