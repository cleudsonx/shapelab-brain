# Skill UI — Floating Companion Mascot (6 Estados + Gaze + Modo Sussurro + Voz `pt-BR`)

> **Origem / Validação Cruzada:** Validado em produção em **2 produtos** do ecossistema ShapeLab:
> - `3reinos.shapelab.ia.br` (`OracleFloatingCompanion`)
> - `ReformAI` (`apps/commercial-portal/public/prisma-assistant-widget.js`)
> **Custo Incremental:** `R$ 0,00/mês` (SVG vetorial inline + CSS keyframes + Web Speech API nativa do navegador).

## 1. Quando Usar
Use este padrão em qualquer produto Web/PWA da ShapeLab que possua assistente guiado, tutor ou suporte contextual e precise de presença amigável **sem** poluir o Hero ou pagar por áudio/imagens externas.

## 2. Arquitetura dos 7 Pilares
1. **Mascote Vetorial SVG com 6 Estados Dinâmicos (`idle`, `listening`, `thinking`, `speaking`, `found`, `refusal`)**
   - `idle`: flutuação suave (`4s`), piscar orgânico (`6.5s`), órbitas lentas.
   - `listening`: aura e órbitas aceleradas enquanto a gaveta/microfone estiver aberto.
   - `thinking`: giro rápido das órbitas durante requisição de IA/RAG.
   - `speaking`: 3 anéis de onda expansivos sincronizados com `speechSynthesis`.
   - `found`: pulso rápido de confirmação ao encontrar resposta verificável.
   - `refusal`: tom âmbar sereno e pausa das órbitas quando fora do escopo homologado.
2. **Olhar Reativo ao Cursor (`Gaze Tracking`)**
   - `pointermove` passivo calcula `dx/dy` normalizados (`-1..1`) e aplica `translate(dx * 3.2px, dy * 2.5px)` no grupo SVG dos olhos.
3. **Balão Contextual Proativo por Rota**
   - Dica curta (`1 frase + 2 ações rápidas`) adaptada a `window.location.pathname`.
   - Dispensável por rota via `sessionStorage` para nunca incomodar.
4. **Modo Sussurro (Recolher para Foco)**
   - Recolhe o mascote (ex.: `84px → 52px`), esconde rótulo e balão, persistido em `localStorage`.
5. **Arraste Persistente com Limite Seguro (`minTop`) + Duplo Clique Reset**
   - `clamp(left, top)` mantém `top >= 88px` (não cobre cabeçalho fixo). Duplo clique restaura ao canto inferior direito.
6. **Seletor Inteligente de Voz Natural `pt-BR` (`speechSynthesis`, Custo Zero)**
   - Prioriza vozes neurais/online do SO/navegador: `Microsoft Francisca/Thalita/Antonio Online (Natural)` → `Google português do Brasil` → `Luciana/Fernanda/Vitória` → fallback `pt-BR`.
   - **Sanitização antes da fala:** remover `**`, `` ` ``, `#`, `•`, emojis e expandir siglas técnicas.
   - **Upgrade opcional (Nível 2):** plugar endpoint Edge TTS (ex.: Gemini TTS com cache KV/R2) quando desejar voz de estúdio idêntica em todos os navegadores.
7. **Recusa Honesta & Citação Verificável**
   - Sempre destacar fonte/base oficial em respostas `found` e usar estado `refusal` quando responder em fallback genérico.

## 3. Template Reutilizável
- Copie e adapte `templates/ui/floating_companion_mascot.js` configurando apenas `brandColor`, `label`, `contextHints` e o callback `onAsk(query)`.
