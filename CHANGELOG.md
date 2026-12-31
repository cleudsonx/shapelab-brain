# Changelog — shapelab-brain

Todas as evoluções notáveis do Shapelab Agent OS são registradas neste arquivo seguindo Semantic Versioning (`VERSION`).

## [2.20.42] - 2026-12-31
### Adicionado (`LL-064`)
- **Lição Aprendida (`ReformAI` `b549cef`, Score `8/10`):**
  - `LL-064`: *Cloudflare Wrangler `routes` substitui Custom Domains existentes* — ao declarar `routes` com `custom_domain: true` no `wrangler.json` para spin-offs em subdomínio, sempre listar o apex (`produto.ia.br`), `www` e `workers_dev: true` para nunca desanexar domínios já em produção (e adicionar `"/"`/`"/index.html"` em `run_worker_first` + reserva em `RESERVED_SUBDOMAINS`).

## [2.20.41] - 2026-12-30
### Adicionado (`LL-062`, `LL-063`, `whatsapp_dual_channel.md`)
- **Lições Aprendidas (`ReformAI` `adb142d`, `120d9f6`):**
  - `LL-062` (Score `8/10`): *Edge-to-CloudRun mTLS Micro-Relay Stateless* para certificados A1 dinâmicos (HMAC-SHA256 + anti-replay `120s` + allowlist SSRF estrita + `buffer.fill(0)` em RAM).
  - `LL-063` (Score `7/10`): *Cloudflare Workers `error code: 1003` em IP literal* (usar hostname DNS) + sanitização `\r\n`/BOM em `EVOLUTION_INSTANCE` (complemento ao `LL-054`).
- **Skill `skills/growth/whatsapp_dual_channel.md` (`ReformAI` `cf6fca1`, `0e798f0`):**
  - Adicionada Seção 6 com padrão executivo Evolution API v2 (`sendMedia` PDF vetorial Edge-safe, enquete clicável `sendPoll`, webhook idempotente *fail-closed* de votos e formatação `pt-BR` estrita).

## [2.20.40] - 2026-12-30
### Adicionado (`LL-061`) & Atualizado (`PRODUCT_MATRIX.md`)
- **`LL-061` (`B2B-personal-ia` `c26b40d`, Score `9/10`):** Padrão de UX de carregamento em 2 camadas para Flutter Web/Mobile — Skeleton Cards com shimmer Dual-Theme + barra fina deslizante de 3px no topo em carregamentos inline (`CLS = 0`), e loader editorial sem caixa com barra gradiente ciano → esmeralda em telas cheias/rotas `deferred as`, com guarda `enableAutoAnimate` para impedir timeout em `pumpAndSettle()`.

## [2.20.39] - 2026-12-30
### Adicionado (`LL-059`, `LL-060`) & Atualizado (`versioning_and_ota_update.md`, `PRODUCT_MATRIX.md`)
- **`LL-059` (`B2B-personal-ia` `48eb710`, Score `10/10`):** Shell LCP estático inline sem assets externos (`prefers-color-scheme`, copy por rota, fade-out em `flutter-first-frame` + failsafe 18s), lazy routes com `deferred as` + `_DeferredRoutePage`, build `--wasm` (`dart:js_interop`) e `Cache-Control: no-cache, must-revalidate` para `/main.dart.wasm`, `/main.dart.mjs` e `/*.part.*`.
- **`LL-060` (`B2B-personal-ia` `9a0e8fb`, Score `7/10`):** Padrão agnóstico de Vitrine Pública B2B2C v3 (Hero editorial sem corte, Owner 1-Click Bar, layout 2 colunas `>=960px` com rail sticky + barra mobile, abas inline anti-bounce, métricas reais-only, `asyncio.gather`, `/og-preview` SSR com CSP + `html.escape` + PII masking, `Expanded` em cards `~340px` e guarda `newline="\n"` no Windows).
- **Skill (`skills/devops/versioning_and_ota_update.md`):** Adicionada diretriz OTA para artefatos WASM e chunks `/*.part.*` + opção de Static LCP Shell semântico.

## [2.20.38] - 2026-12-29
### Adicionado (`LL-056`, `LL-057`, `LL-058`)
- **Lições Aprendidas (`ReformAI` `4f0bfb6`):**
  - `LL-056` (Score `10/10`): Multiplexação de Cron Diário no Cloudflare Free Tier (`code 10072`) usando 1 trigger `*/5 * * * *` + guarda diária de idempotência em KV.
  - `LL-057` (Score `8/10`): Lote Assíncrono Dual-Mode (`ctx.waitUntil` Free + R2/Queues plug-and-play) e Servidor MCP Streamable HTTP (`POST /mcp`) no mesmo Worker.
  - `LL-058` (Score `8/10`): Complemento ao `LL-029` — rodar `install.js` de `esbuild` e `workerd` quando `npm warn install-scripts` deixar `workerd-windows-64/bin` vazio no Windows.

## [2.20.37] - 2026-12-29
### Adicionado (`LL-055`)
- **Lição Aprendida `LL-055` (`growth-core` `f84fba5`, Score `9/10`):** Arquitetura Dual-Brain (S1 Bayesiano `<15ms` zero tokens + S2 Máquina Durável de 9 Estados + `Guardian_Auditor_Agent` isolado com `prohibit_self_approval=true` + Ponte HMAC M2M + `POST_DEPLOY_WATCH` 5 min com Auto-Rollback).

## [2.20.36] - 2026-12-28
### Adicionado (`LL-054`)
- **Lição Aprendida `LL-054` (`growth-core` `d5d331c`, Score `9/10`):** Sanitizar secrets contra `\r\n` anexado por pipes PowerShell no `npx wrangler secret put`, aplicando `cleanEnv()` nos adaptadores externos e upload via `child_process.spawnSync` (UTF-8 sem newline).

## [2.20.35] - 2026-12-28
### Adicionado (`LL-053`)
- **Curator Radar 1-Clique (`eco-neural`):** fix(web-public): suportar metodo HEAD em /sl-health/live e /sl-health/ready.

## [2.20.34] - 2026-12-28
### Adicionado (`LL-052`)
- **Curator Radar 1-Clique (`B2B-personal-ia`):** feat(coaches): implement Social Hub & Editorial Gallery (Supabase RLS, FastAPI, Flutter).

## [2.20.33] - 2026-12-28
### Adicionado (`LL-051`)
- **Curator Radar 1-Clique (`B2B-personal-ia`):** fix(payments): disable Asaas notification fee, harden auth fallback & add trainer Web Push.

## [2.20.32] - 2026-12-28
### Adicionado (`LL-050`)
- **Curator Radar 1-Clique (`B2B-personal-ia`):** fix(ledger): add missing asyncio import for BCB 4893 WORM persistence.

## [2.20.31] - 2026-12-28
### Adicionado (`LL-046`..`LL-049`)
- **Lições validadas no `eco-neural` (Sprints 9/10):**
  - `LL-046` (**9/10**): *Dual-Mounted Same-Origin Admin Console* (`Zero-CORS`, `minAal: 2`).
  - `LL-047` (**10/10**): *Atomic Sliding Rate Limiter* em SQLite/D1 via `INSERT ... ON CONFLICT ... RETURNING`.
  - `LL-048` (**8/10**): *CSS Guardrails* para anchor scroll (sem duplicar `scroll-margin-top`) e gradient text descenders (`line-height >= 1.22`, sem `overflow: hidden`).
  - `LL-049` (**9/10**): Evitar `Error 1042 / HTTP 503` em probes Worker-to-Worker na Cloudflare usando Custom Domains (`custom_domain: true`) ou Service Bindings e suportando `GET` + `HEAD` nos healthchecks.

## [2.20.30] - 2026-12-25
### Adicionado (`skills/ui/edge_tts_kv_fallback.md`)
- **Padrão Edge Neural TTS + Cache KV + Fallback Local (Score `9/10`):** promovido a partir do `ReformAI` (`5188881`) para uso em assistentes flutuantes (`ReformAI`, `3reinos`, `Mr. Coach`). Documenta proxy Edge para `gemini-3.8-flash-lite-tts` (`POST /v1beta/interactions`), sanitização e teto de `650` caracteres, allowlist de vozes, cache KV por SHA-256 (TTL 30 dias), rate-limit por IP apenas em *cache-miss*, cache em memória (`blobUrl`) no cliente e fallback automático gratuito (`R$ 0,00`) para `speechSynthesis`.

## [2.20.29] - 2026-12-25
### Adicionado (\skills/ui/floating_companion_mascot.md\, \	emplates/ui/floating_companion_mascot.js\)
- **Padrão Cross-Product Floating Companion Mascot (Score \9/10\):** promovido após validação em **2 produtos** (reinos.shapelab.ia.br\ e \ReformAI\ 921b0b\). Inclui arquitetura SVG de 6 estados (\idle\, \listening\, \	hinking\, \speaking\, \ound\, efusal\), *gaze tracking* passivo, balão contextual dispensável por rota, **Modo Sussurro** persistido em \localStorage\, arraste com limite \minTop\ + duplo clique para reset e **seletor inteligente de voz neural \pt-BR\** (\speechSynthesis\ custo \R$ 0,00\ + sanitização de Markdown para fala).

## [2.20.28] - 2026-12-24
### Adicionado (`LL-045`)
- **Curator Radar 1-Clique (`B2B-personal-ia`):** feat(b2b-funnel): align /b2b, /science, /coaches and /professor/cadastro 100% with approved dual-theme proposal.

## [2.20.27] - 2026-12-24
### Adicionado (`LL-044`)
- **Curator Radar 1-Clique (`growth-core`):** feat(compliance): auto re-audit 360 Readiness on release-hook and Sunday cron.

## [2.20.26] - 2026-12-24
### Adicionado (`LL-043`)
- **Curator Radar 1-Clique (`B2B-personal-ia`):** feat(growth): fix OG URLs, guard growth.js, capture UTMs, emit funnel events & 1-click trainer activation.

## [2.20.25] - 2026-12-24
### Adicionado (`LL-042`)
- **Curator Radar 1-Clique (`B2B-personal-ia`):** feat(b2b): sync Dual-Theme, 4-plan carousel (monthly/yearly -20%), 3-student starter & signup CTAs.

## [2.20.24] - 2026-12-24
### Adicionado (`LL-041`)
- **Curator Radar 1-Clique (`B2B-personal-ia`):** feat(b2b-funnel): align /b2b, /science, /coaches and /professor/cadastro 100% with approved dual-theme proposal.

## [2.20.23] - 2026-12-24
### Adicionado (`LL-040`)
- **Curator Radar 1-Clique (`growth-core`):** feat(ai): add Copilot 360 D1 memory, Playbook Optimizer A/B, 1-click bridges, FinOps telemetry and Sunday cron dual persistence.

## [2.20.22] - 2026-12-24
### Atualizado (`PRODUCT_MATRIX.md`, `cockpit_app.html`)
- **Matriz de Vacinas (`memory/PRODUCT_MATRIX.md`):** Adicionadas colunas de `growth-core` e `eco-neural` na tabela de adoção de skills (Seção 2), eliminando o viés de `0%` na média global.
- **Cockpit (`scripts/cockpit_app.html`):** Adicionado `computeVaccineStats` — produtos sem vacinas aplicáveis exibem `N/A` e ficam excluídos do denominador de `avgVac`.

## [2.20.21] - 2026-12-23
### Atualizado (`PRODUCT_MATRIX.md`, `.gitignore`)
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Reconciliadas as versões `.shapelab` dos 8 produtos locais verificados pelo `brain_doctor.ps1` (`B2B-personal-ia`, `ReformAI`, `Smart-EV-Hub`, `mecanic-saas`, `sindico-saas`, `petloop-saas`, `oraculo-virtual`, `growth-core`) para `v2.20.19`.
- **Higiene do repositório (`.gitignore`):** Ignorado diretório de cache local `.wrangler/`.

## [2.20.20] - 2026-12-23
### Modernização, SSOT & Blindagem Zero-Trust
- **SSOT (`scripts/sync_artifacts.mjs`):** Sincronizador zero-deps (`--check`) entre `scripts/`, `plugins/shapelab-os/mcp/` e `infra/cockpit-edge/public/` integrado ao CI (`vaccine_audit.yml`).
- **Segurança Edge (`infra/cockpit-edge/src/core/access-guard.ts` & `wrangler.jsonc`):** Verificação criptográfica RS256 via JWKS para `Cf-Access-Jwt-Assertion` (fail-closed se `CF_ACCESS_TEAM_DOMAIN` ausente) e `workers_dev: false`.
- **Cockpit Edge Resiliente (`infra/cockpit-edge/src/index.ts` & `notify.ts`):** Cache em memória (TTL 2 min + `?refresh=1`) no `loadBrainSnapshot`, `totalSkills` dinâmico, `/api/growth` apontando para `/api/health`, e Sentinel Cron integrado ao `notifyAdminWhatsApp` com cooldown de 1h por produto.
- **Higiene & Testes:** `INDEX.md` e `README.md` sincronizados; `memory/semantic_index.json` reconstruído (175 chunks, `brainRoot: "."` portátil); `scripts/test_plugin_mcp.mjs` hermético para CI; testes comportamentais reais em `infra/cockpit-edge/tests/behavior.test.mjs`.

## [2.20.19] - 2026-12-22
### Adicionado (`LL-039`, `fleet_targets.json`, `PRODUCT_MATRIX.md`)
- **Lição Aprendida `LL-039` (`memory/LESSONS_LEARNED.md`):** Limites Cloudflare Free (`code 7406`: 10 bancos D1; `code 10072`: 5 cron triggers), isolamento por prefixo de namespace (`eco_*`) em D1 compartilhado, testes WORM `node:sqlite` zero-symlink em Node 26/Windows e `HSTS`/`nosniff`/`Referrer-Policy` global via Response Header Transform Rule gratuita (origem `eco-neural`, Score `9/10`).
- **Frota & Matriz:** Registrado `eco-neural` (`v0.4.0` / SPEC v3.1) em `memory/fleet_targets.json` e `memory/PRODUCT_MATRIX.md`.

## [2.20.18] - 2026-12-22
### Adicionado (`LL-037`, `LL-038`)
- **Lição Aprendida `LL-037` (`memory/LESSONS_LEARNED.md`):** Suite Edge de produção (`growth-core` `de6896e`, Radar `9/10`): watchdog proativo, sitemap dinâmico, waitlist dispatch, relatório executivo e webhooks duais de billing Asaas/Stripe.
- **Lição Aprendida `LL-038` (`memory/LESSONS_LEARNED.md`):** Padrão de AI Cockpit (`growth-core` `68e393a`, Radar `8/10`): grid categorizado 4×2, gauge SVG de score, persistência de runs em D1 (`0014_agent_runs.sql`) e sincronia zero-stale-state.

## [2.20.17] - 2026-12-22
### Adicionado (`LL-035`, `LL-036`)
- **Lição Aprendida `LL-035` (`memory/LESSONS_LEARNED.md`):** Padrão de `/demo` Dual-Theme com alternância Focus/Grid no player principal e compartilhamento/cópia nativa de comprovantes financeiros (origem `B2B-personal-ia` `4ce4110`, Radar `9/10`).
- **Lição Aprendida `LL-036` (`memory/LESSONS_LEARNED.md`):** Espelhamento resiliente de telemetria HMAC do `growth-core` diretamente em endpoints Edge Worker + geração automatizada de PDFs executivos (origem `ReformAI` `2afc0d8`, Radar `8/10`).

## [2.20.16] - 2026-12-21
### Adicionado & Atualizado (`LL-034`, `versioning_and_ota_update.md` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-034` (`memory/LESSONS_LEARNED.md`):** Web Push Declarativo (`web_push: 8030` RFC 8030) + Service Worker isolado (`/push/push-sw.js`) protegido do `triggerPwaReload()` no OTA PWA + *self-healing* automático para endpoints VAPID expirados (`HTTP 404/410`).
- **Adendo em Skill (`skills/devops/versioning_and_ota_update.md`):** Preservação obrigatória do escopo `/push/` durante limpeza de Service Workers no reload OTA.
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Sincronizada versão do `B2B-personal-ia` (`Mr. Coach`) para `v2.20.16`.

## [2.20.15] - 2026-12-17
### Adicionado & Atualizado (`LL-033` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-033` (`memory/LESSONS_LEARNED.md`):** Ciclo LGPD para CRM multi-tenant (Art. 16, I + Art. 18): bloqueio `HTTP 409` em `DELETE` com vínculo fiscal/operacional ou sentinela, endpoints `POST .../anonymize` (scrubbing PII preservando ID/histórico fiscal) e `GET .../export`, além de rotas SSR `/privacidade` (Controladora vs. Operadora) e `/termos` protegidas em `run_worker_first`, `robots.txt` e `sitemap.xml`.
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Sincronizada versão do `mecanic-saas` (`Mecanic Lab`) para `v2.20.15`.

## [2.20.14] - 2026-12-16
### Adicionado & Atualizado (`LL-032` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-032` (`memory/LESSONS_LEARNED.md`):** Padrão de cofre fiscal multi-tenant para Certificado Digital A1 (`.pfx`/`.p12`) e `CSC Token` com `AES-256-GCM` (`v1:<iv>:<cipher>`), validação ASN.1 `0x30`, sanitização estrita de `*_enc` (`has_certificate`/`has_csc_token`), gate de prontidão homologação vs. produção e motor dual `Focus NFe` / `Nuvem Fiscal` com suporte `<IBSCBS>`.
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Sincronizada versão do `mecanic-saas` (`Mecanic Lab`) para `v2.20.14`.

## [2.20.13] - 2026-12-16
### Adicionado (`LL-031`)
- **Lição Aprendida `LL-031` (`memory/LESSONS_LEARNED.md`):** Padronização de baixa latência *end-to-end*: JWKS não-bloqueante (`asyncio.to_thread`), pool `httpx.AsyncClient` mock-safe, cache curto de auth (`15s`) com invalidação explícita, `GZipMiddleware`, split `ETag 304` (`no-cache, must-revalidate` em bundles JS/fontes vs `no-store` nos entrypoints OTA) e *Stale-While-Revalidate* + `Future.wait` no Flutter.

## [2.20.12] - 2026-12-16
### Adicionado & Atualizado (`LL-029`, `LL-030` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-029` (`memory/LESSONS_LEARNED.md`):** Contorno para falha de `workerd`/Wrangler em pastas OneDrive no Windows (`%TEMP%\wrangler-cli`) e saneamento de bindings D1 órfãos no `wrangler.jsonc` (erro Cloudflare `10181`) com arquivamento do slot no `CONTROL_DB`.
- **Lição Aprendida `LL-030` (`memory/LESSONS_LEARNED.md`):** Padrão Flutter `360px`-first (shell em 3 breakpoints, `ConstrainedBox` + `SingleChildScrollView` em diálogos, `LongPressDraggable` mobile) e fluxo cross-platform de instalação PWA (`beforeinstallprompt` + fallback iOS Safari + `manifest.json` `shortcuts`).
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Sincronizada versão do `mecanic-saas` (`Mecanic Lab`) para `v2.20.12`.

## [2.20.11] - 2026-12-16
### Adicionado & Atualizado (`LL-028` + `flutter_edge_to_edge.md`)
- **Lição Aprendida `LL-028` (`memory/LESSONS_LEARNED.md`):** Padronização de performance 60fps em Flutter Mobile + Web/PWA via `LazyIndexedStack` (eliminação de boot request storm mantendo `0ms` entre abas), isolamento de listeners de scroll em `ValueNotifier`/throttling, guarda `kIsWeb` e opt-in em `BackdropFilter`, debounce 300ms em buscas e `cacheWidth` seguro apenas em imagens não-GIF.
- **Adendo em Skill (`skills/ui/flutter_edge_to_edge.md`):** Nova Seção 7 (*Performance 60fps & Zero-Jank*).

## [2.20.10] - 2026-12-15
### Adicionado & Atualizado (`LL-027` + `asaas_split.md`)
- **Lição Aprendida `LL-027` (`memory/LESSONS_LEARNED.md`):** Compliance Apple/Google Play (exclusão in-app com anonimização LGPD de PII preservando Ledger WORM BCB 4893, Store-Safe nativo e `usesCleartextTraffic="false"`), consolidação estrita de RLS (`1` política por `(tabela, role, cmd)`, `(SELECT auth.*())` e isolamento `TO service_role`) e camada distribuída Redis + fallback gracioso em memória.
- **Adendo em Skill (`skills/payments/asaas_split.md`):** Gotchas de produção cobrindo `split_applied_on_gateway` anti-double-credit, hidratação do último hash WORM no `lifespan` e saques `pending_payout` *fail-closed* sob teto diário.

## [2.20.9] - 2026-12-09
### Adicionado & Atualizado (`LL-026` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-026` (`memory/LESSONS_LEARNED.md`):** Proteção contra unmount de Workspace em `refreshMe()` silencioso (`loading && !me`), remoção de boilerplate instrucional no `websearch_to_tsquery` e janela centrada na evidência para o Decision Gate em chunks densos.
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Sincronizada versão do `oraculo-virtual` para `v2.20.9`.

## [2.20.8] - 2026-12-09
### Adicionado & Atualizado (`LL-025` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-025` (`memory/LESSONS_LEARNED.md`):** Proteção *fail-fast* contra espera silenciosa de `Retry-After` em `HTTP 429` no `google-genai` v3 via `http_options={"retry_options": {"attempts": 1}}` + `asyncio.wait_for` na abertura de stream SSE.
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Sincronizada versão do `oraculo-virtual` para `v2.20.8`.

## [2.20.7] - 2026-12-09
### Adicionado & Atualizado (`LL-024` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-024` (`memory/LESSONS_LEARNED.md`):** Migração `client.aio.*` + singleton por `(loop, api_key)` sem vazar BYOK, liberação da sessão SQLAlchemy antes de streaming SSE e desacoplamento condicional de `pg_trgm` + `= ANY(uuid[])` em consultas híbridas Postgres/pgvector.
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Sincronizada versão do `oraculo-virtual` para `v2.20.7`.

## [2.20.6] - 2026-12-08
### Adicionado & Atualizado (`LL-023` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-023` (`memory/LESSONS_LEARNED.md`):** Eliminação de *Head-of-Line Blocking* em filas Cloud Tasks + Cloud Run via ordenação *leves primeiro*, auto-fatiamento em lotes de 64 páginas com self-chaining e `task_id` determinístico (HTTP `409` idempotente), além de mitigação de travas `idle in transaction` deixadas por rollouts no Postgres/Supabase.
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Sincronizada versão do `oraculo-virtual` para `v2.20.6`.

## [2.20.5] - 2026-12-08
### Adicionado (`LL-022`)
- **Lição Aprendida `LL-022` (`memory/LESSONS_LEARNED.md`):** Padrão serverless *fail-closed* para ingestão pesada (Cloud Tasks REST `dispatchDeadline=1800s` -> Cloud Run Worker dedicado com `X-Worker-Secret` HMAC) combinado a OCR paralelo em lotes (`8 págs x 2 workers`) com heartbeat e checkpoint retomável em JSONB.

## [2.20.4] - 2026-12-08
### Adicionado & Atualizado (`LL-021` + `PRODUCT_MATRIX`)
- **Lição Aprendida `LL-021` (`memory/LESSONS_LEARNED.md`):** Contorno custo zero para `501 UNIMPLEMENTED` de `gcloud beta run domain-mappings create` em `southamerica-east1` usando Cloudflare Worker Reverse Proxy (`custom_domain: true`, remoção de `host` para SNI nativo e preservação de body bruto HMAC + `x-forwarded-*`).
- **Adendo em Skill (`skills/devops/cloud_run_stateless_cutover.md`):** Documentada a restrição `501 UNIMPLEMENTED` em São Paulo e o padrão com Cloudflare Worker Proxy como alternativa ao Cloud Load Balancer.
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):** Atualizado `B2B-personal-ia` para `✅` em `cloud_run_stateless_cutover.md` e deploy principal em Cloud Run (`southamerica-east1`).

## [2.20.3] - 2026-12-07
### Adicionado (`oraculo-virtual` + `LL-020`)
- **Novo Produto na Frota ShapeLab (`memory/PRODUCT_MATRIX.md` & `memory/fleet_targets.json`):** Onboarding oficial do **Oráculo Virtual** (`oraculo-virtual` em `https://oraculo.shapelab.ia.br`, Cloudflare Workers + Cloud Run + Supabase).
- **Lição Aprendida `LL-020` (`memory/LESSONS_LEARNED.md`):** Arquitetura RAG FinOps de 4 camadas (Clone 0-Token por `file_hash`, OCR Flash-Lite em micro-lotes com escalonamento automático, Cache TTL LRU + fastpath heurístico e Decision Gate compacto).

## [2.20.2] - 2026-12-03
### Adicionado & Documentado (`LL-018` e `LL-019`)
- **Lição Aprendida `LL-018` (`memory/LESSONS_LEARNED.md`):** Blindagem de cutovers Cloud Run + Hosting contra reversões silenciosas por fallbacks de GitHub Repository Variables (`vars.*`) e mascaramento de IAM/APIs ausentes por `continue-on-error: true`.
- **Lição Aprendida `LL-019` (`memory/LESSONS_LEARNED.md`):** Diagnóstico, recuperação sem perda de histórico e prevenção contra desidratação de `.git/objects/pack/*.pack` pelo OneDrive Files On-Demand no Windows (`fatal: unable to read tree entries HEAD`).

## [2.20.1] - 2026-12-02
### Adicionado
- **`LL-017` (`memory/LESSONS_LEARNED.md`):** Registro de *fail-closed* AES-GCM + *burn-after-reading* para API keys provisionadas no checkout e liquidação financeira CAS em SQLite/D1 via `DB.batch`.
- **Adendos em Skills (`auth_anti_takeover.md` §7 & `asaas_split.md` §6):** Cifragem at-rest sem fallback plaintext, limpeza após primeira leitura e padrão atômico CAS equivalente ao `SELECT ... FOR UPDATE` para Cloudflare D1/SQLite.

## [2.20.0] - 2026-12-02
### Adicionado & Inovado
- **Frota Completa (6 Produtos Ativos) & Matriz Automática:**
  - `sindico-saas` (*Sind Shape*) e `petloop-saas` (*Pet Loop*) unificados em `memory/fleet_targets.json`, `memory/PRODUCT_MATRIX.md` e carregados dinamicamente no servidor MCP (`shapelab_brain_mcp.mjs`).
- **Starter Executável & Auto-Registro no `brain_scaffold_saas` (`v3.9.0`):**
  - Ao criar um SaaS, além dos manifestos, gera `theme-controller.js` (Dual-Theme WCAG), `footer-endorsement.html` (*House of Brands*), Deep Health (`/api/health`) e guard RBAC *fail-closed* por stack, além de auto-registrar na `memory/PRODUCT_MATRIX.md`.
- **4 Novas Capacidades & Abas no Founder Cockpit (11 Abas + MCP Server `v3.9.0` com 17 Tools):**
  - **📊 FinOps & Quota (`brain_finops_quota` / `/api/finops`):** consumo mensal estimado no GitHub Actions, % da cota, status de workflows e *CI Shield*.
  - **🚀 Fleet Broadcast (`brain_fleet_broadcast` / `/api/fleet-broadcast`):** vacinação e Auto-Heal em massa nos 6 produtos em 1 clique com `[skip ci]` opcional.
  - **☁️ Edge Provisioner (`brain_edge_provisioner` / `/api/edge-provision`):** auditoria de `wrangler.jsonc`, Secrets no GitHub, status DNS e comandos Cloudflare Workers/D1.
  - **🧠 Curator Radar (`brain_curator_radar` / `/api/curator-radar`):** varredura automática dos últimos commits dos 6 repositórios com pontuação pela Rubrica 0–10 para promoção ao Brain.

## [2.19.2] - 2026-11-28
### Adicionado & Melhorado
- **Novo Produto na Frota (`mecanic-saas` / Mecanic Lab):**
  - Registrado em `memory/fleet_targets.json` (`https://auto.shapelab.ia.br`, Flutter Web + Cloudflare Workers + D1) e na matriz de adoção (`memory/PRODUCT_MATRIX.md`).
- **Modernização & Blindagem do Founder Cockpit (`scripts/cockpit_server.mjs` + `scripts/cockpit_app.html`):**
  - CORS restringido a `http://localhost:3333` / `http://127.0.0.1:3333` (bloqueando origens externas) e validação de `projectId` por allowlist.
  - Frota, filtros, select de Auto-Heal, colunas da Matriz de Vacinas e contagem `totalSkills` 100% dinâmicos a partir de `fleet_targets.json` e `skills/**/*.md`.
  - Badges de working tree Git local (`gitDirtyCount`) e proteção de cota CI (`CI Shield OK`) por produto, botão `Brain Doctor` (`/api/doctor`), auto-refresh (20s) e smoke test dinâmico em `scripts/test_plugin_mcp.mjs`.

## [2.19.1] - 2026-11-26
### Alterado
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):**
  - Atualizado o status do `Smart-EV-Hub` para `✅` em `auth_anti_takeover.md#6` (`webauthn_service.py` + Migration `006`), `whatsapp_dual_channel.md` (`whatsapp_dual_channel.py` Meta + Evolution) e `developer_terminal_widget.md` (`mobile/web/developers/` Prism S).

## [2.19.0] - 2026-11-25
### Adicionado
- **Skill de Token FinOps & Engenharia de Alta Alavancagem (`skills/ai/token_finops_high_leverage.md` + plugin `shapelab-os`):**
  - Guia completo para maximizar produtividade, qualidade de código, velocidade, assertividade e inovação no pacote **Gemini 4 Pro / Antigravity** e na API Gemini em produção com custo mínimo de tokens.
  - Inclui matriz de roteamento assimétrico (*Think with Pro, Grind with Flash*), higiene da janela de contexto ($O(T^2)$), batching radical por fase, template de prompt Spec-First de alta densidade, estratégias de produção (`Context Caching`, `response_schema`, `thinking_budget`, `Reserve-Execute-Release`) e checklist operacional.
- **Governança & Indexação (`INDEX.md`, `memory/PRODUCT_MATRIX.md`, `memory/semantic_index.json`):**
  - Skill catalogada em `INDEX.md`, marcada como ativa nos 3 produtos via plugin `shapelab-os` e indexada no motor semântico.

## [2.18.0] - 2026-11-25
### Adicionado & Componentização UI Cross-Produtos (`LL-016`)
- **Developer Terminal Widget Modular (Padrão macOS / Big Tech):**
  - Criação do template HTML autocontido `templates/ui/developer_terminal_widget.html` e da factory JavaScript vanilla `templates/ui/developer_terminal_widget.js` (`createDeveloperTerminal()`), sem nenhuma dependência externa e estilizados com Tailwind CSS + Prism S Neon.
  - Suporte a abas dinâmicas de linguagens (`cURL`, `Node.js`, `Python`, `200 OK Response`), botão de cópia com Clipboard API nativa e feedback visual, e telemetria de latência Edge/JWS com pulso animado.
  - Documentação da Skill Oficial em `skills/ui/developer_terminal_widget.md` com guia de integração para `B2B-personal-ia` (Webhooks WhatsApp/Asaas), `Smart-EV-Hub` (APIs OCPP) e novos SaaS.
  - Registro da Lição Aprendida `LL-016` em `memory/LESSONS_LEARNED.md` e atualização da matriz de adoção em `memory/PRODUCT_MATRIX.md`.
  - Reconstrução do índice semântico (`memory/semantic_index.json`).

## [2.17.2] - 2026-11-25
### Corrigido & Segurança de Mensageria (`LL-015`)
- **Guardrail de Onboarding e Validação Temporal de Convites em Webhooks:**
  - Padronizada a validação temporal estrita de convites pendentes (`expires_at > NOW()`) na identificação de remetentes de mensageria (WhatsApp/SMS).
  - Implementado Guardrail de Onboarding *fail-closed* que intercepta interações e cliques de botões de convidados não cadastrados, orientando a ativação pelo link oficial do convite sem executar regras de negócio nem poluir o painel do profissional.
  - Registrada a lição aprendida `LL-015` em `memory/LESSONS_LEARNED.md`.

## [2.17.1] - 2026-11-25
### Corrigido & Blindagem FinOps CI/CD (`LL-014`)
- **Proteção contra consumo indevido de cota do GitHub Actions:**
  - Adicionado `'.shapelab'` (entrada gitlink do submódulo sem barra) junto a `'.shapelab/**'` no `paths-ignore` de `templates/github_workflow_ci_preflight.yml`, corrigindo o comportamento em que bumps de submódulo ainda disparavam esteiras CI em repositórios privados.
  - Adicionado `[skip ci]` na mensagem de commit de atualização do ponteiro `.shapelab` em `scripts/brain_sync.ps1`, `scripts/brain_sync.sh` e `scripts/cockpit_server.mjs` (que também passa a sincronizar `scripts/brain_sync.ps1`).
  - Documentada a Lição Aprendida `LL-014` em `memory/LESSONS_LEARNED.md` com reconstrução do índice semântico.

## [2.17.0] - 2026-11-25
### Alterado
- **Arquitetura House of Brands & Endosso Institucional (`skills/brand/shapelab_brand_identity.md`, `assets/brand/brand_manifest.json`, `CORE_CONSTITUTION.md`):**
  - Definida a separação estrita entre a marca institucional da Venture Builder (**ShapeLab — Prism S Neon**) e a identidade comercial exclusiva de cada produto (**Mr. Coach**, **ReformAI**, **Smart EV Hub** e novos SaaS).
  - Estabelecida regra *Anti-Override* preservando nome, paleta, ícone do aplicativo (`AppIcon` / `Adaptive Icon`), splash screen e criativos publicitários próprios de cada app.
  - Padronizado o **endosso discreto no rodapé** (`AppVersionFooter` / footer HTML) e nos **metadados das lojas Apple App Store (Guidelines 2.3.7 & 4.3) e Google Play Store** (`Developer/Seller Name: ShapeLab`, `Copyright`, `Privacy Policy` e assinatura no final da descrição).
- **Matriz de Produtos & Scaffolding (`memory/PRODUCT_MATRIX.md`, `scripts/tools/scaffold_saas.mjs`):**
  - Atualizada a matriz refletindo 100% de adoção do modelo *House of Brands + Endosso* nos produtos e atualizado o `README.md` gerado para novos SaaS com as regras de autonomia visual e boas práticas de loja.
  - Índice semântico (`memory/semantic_index.json`) reconstruído para consulta pelas tools MCP.

## [2.16.0] - 2026-11-25
### Adicionado
- **ShapeLab OS v3.8.0 (`shapelab-os`) & Live Cockpit Server (`scripts/cockpit_server.mjs`):**
  - Integração HTTP local (`http://127.0.0.1:3333`) com rotas reais `/api/sync`, `/api/auto-heal`, `/api/scaffold`, `/api/telemetry`, `/api/semantic-search` e `/api/audit`.
  - Interface do Cockpit (`scripts/cockpit_app.html`) expandida com **7 abas**, incluindo **🏗️ Scaffold SaaS (1-Clique)**, listeners reais de re-auditoria (`btnAuditRunProduct` / `btnAuditRunGlobal`) e **Bridge Dual** (Live Server HTTP + MCP App `postMessage` SEP-1865).
- **5º Healer Autônomo (`ci_preflight_workflow`) & Suporte a `vaccineType` (`scripts/tools/auto_heal.mjs`):**
  - Correção do contrato `apply: true` no `cockpit_server.mjs` e injeção automática de `.github/workflows/ci_preflight.yml` via `templates/github_workflow_ci_preflight.yml`.
- **Alvos de Telemetria Configuráveis (`memory/fleet_targets.json` + `scripts/tools/fleet_telemetry.mjs`):**
  - Suporte a `stage: "production" | "provisioning"` com fallback de probe evitando falsos negativos enquanto domínios aguardam provisionamento.
- **Suíte de Smoke Tests Automatizados (`scripts/test_plugin_mcp.mjs`):**
  - Validação de ponta a ponta via JSON-RPC stdio das 13 tools MCP, 6 resources, portabilidade de caminhos e integridade da UI do Cockpit.

### Alterado
- **Portabilidade Zero-Hardcode & Governança (`hooks/session_start.ps1`, `scripts/brain_doctor.ps1`):**
  - Substituição de caminhos absolutos de usuário por `os.homedir()` / `$HOME` e leitura dinâmica de versões em `plugin.json` e `VERSION`.
  - Validação completa dos 4 scripts de hooks em `scripts/brain_doctor.ps1`.

## [2.15.0] - 2026-11-24
### Adicionado
- **Lição Aprendida `LL-013` (`memory/LESSONS_LEARNED.md`):**
  - Documentação do padrão arquitetural de resiliência para checkout de submódulo cross-repo (`.shapelab`) no GitHub Actions.
  - Desacoplamento do checkout principal, injeção condicional de `SHAPELAB_BRAIN_PAT` (`url..insteadOf`), `continue-on-error: true` e fallback gracioso via `::notice` na ausência do secret em runners ou forks públicos.
- **Resiliência no Template Preflight (`templates/github_workflow_ci_preflight.yml`):**
  - Atualização do template oficial de CI Preflight Gate com checkout tolerante a falhas e verificação condicional de presença de `.shapelab/scripts/ci_preflight_check.mjs`.
  - Suporte dinâmico a versão SemVer do Brain no scaffolding autônomo (`scripts/tools/scaffold_saas.mjs`).

### Alterado
- **Matriz de Produtos (`memory/PRODUCT_MATRIX.md`):**
  - Registro da esteira GitHub Actions com Preflight Gate Resiliente no `ReformAI`.

## [2.14.0] - 2026-11-24
### Adicionado
- **Brain Auto-Heal Engine (Inovação 1 — `brain_auto_heal` & CLI `--fix`):**
  - Implementação de `scripts/tools/auto_heal.mjs` para autocorreção automática de conformidade pré-commit e pré-push.
  - Correção autônoma de `analysis_options.yaml` (injeção de `fatal_infos: true`), sincronização de manifestos `version.json` e `pubspec.yaml` (32-bit safe `YYYYMMDDNN`), injeção de headers anti-cache `no-store` no `firebase.json` e alinhamento de scripts `brain_sync.ps1`.
  - Suporte à flag `--fix` na CLI `scripts/ci_preflight_check.mjs`.
- **Central Fleet Telemetry (Inovação 3 — `brain_fleet_telemetry`):**
  - Implementação de `scripts/tools/fleet_telemetry.mjs` para monitoramento ativo e contínuo de endpoints em produção (Firebase/Render, Cloudflare, Cloud Run), medindo latência RTT em ms, headers de segurança HSTS/CSP e taxa de disponibilidade da frota.
- **One-Click SaaS Generator (Inovação 4 — `brain_scaffold_saas`):**
  - Implementação de `scripts/tools/scaffold_saas.mjs` permitindo a criação de um novo produto SaaS completo em segundos: inicialização Git, submódulo `.shapelab` apontado para o HEAD central, workflow de Preflight CI Gate configurado, manifestos e lints 100% blindados de fábrica.
- **Total de 13 Ferramentas MCP Ativas:**
  - Atualização do servidor central `scripts/shapelab_brain_mcp.mjs` e do plugin global `shapelab-os` (**v3.7.0**).


## [2.13.0] - 2026-11-24
### Adicionado
- **Busca Semântica Híbrida no Servidor MCP (Opção D — `brain_semantic_search`):**
  - Implementação da engine semântica híbrida em `scripts/tools/semantic_search.mjs` (Zero-Dependencies, Node.js ESM nativo):
    - **Chunking Semântico com Máquina de Estados:** Rastreamento rigoroso de blocos de código (` ``` ` e `~~~`) prevenindo falsos cabeçalhos, divisão inteligente por seções `##` e `###`, e segmentação de tabelas em `LESSONS_LEARNED.md` preservando cabeçalhos em cada chunk.
    - **Normalização e Dual-Tokenization:** Tratamento Unicode NFKD, remoção de diacríticos, preservação de identificadores compostos (`is_demo`, `amount_cents`, `anti-takeover`, `southamerica-east1`), splitting em camelCase/snake_case/kebab-case e extração automática de `domainIds` (`RFC-7515`, `BCB-4893`, `LL-xxx`).
    - **Stopwords Bilíngues (PT-BR / EN):** Lista otimizada com allowlist de termos técnicos essenciais (`id`, `ip`, `db`, `ui`, `ux`, `qa`, `os`, `js`, `ts`, `rls`, `jwt`, `jws`, `ota`, `pwa`, `bcb`, `worm`, `mcp`).
    - **Expansão de Sinônimos Conceituais ShapeLab:** Mapeamento determinístico de conceitos (ex.: `passkeys` ↔ `webauthn`/`cbor`/`signcount`, `double-spend` ↔ `durable lease`/`for update`/`idempotencia`, `tela-branca` ↔ `initassetcacheguard`/`ota`/`cache-busting`).
    - **Ranqueamento Híbrido BM25+ & Vector Space:** BM25 com saturação $k_1 = 1.2$, $b = 0.75$, ponderação de campos (3.0x em títulos, 2.5x em tags/domínios, 1.0x no corpo) e pesos por tier, somado ao Cosine Similarity TF-IDF.
    - **Fusão Recíproca de Ranks (RRF):** Algoritmo $\frac{1}{60 + Rank_{BM25}} + \frac{1}{60 + Rank_{Cosine}}$ com normalização de pontuação entre 0.0 e 1.0.
  - **Gerador de Índice CLI (`scripts/build_semantic_index.mjs`):** Gera `memory/semantic_index.json` (123 chunks indexados em 15 categorias, tempo de geração < 100ms e carregamento < 5ms).
  - **Tool MCP `brain_semantic_search`:** Exposta no servidor central (`shapelab_brain_mcp.mjs`) e no plugin `shapelab-os` (`v3.6.0`), suportando filtros estruturados por `category`, `docType`, `topK`, `minScore` e snippet inteligente (`fullText: false` padrão para máxima economia de tokens).


## [2.12.0] - 2026-11-24
### Adicionado
- **MCPs Verticais de Domínio no Servidor MCP Nativo (Opção C):**
  - Implementação modular de 3 ferramentas de alta precisão em `scripts/tools/` (Zero-Dependencies, Node.js ESM puro):
    - `fintech_validate_jws` (`scripts/tools/fintech_jws.mjs`): Validação completa de JWS Compact Serialization (RFC 7515). Proteção Zero-Trust contra `alg: none`, Key Confusion, injeção de headers críticos (`jwk`, `jku`, `x5u`, `x5c`, `crit`) e base64url não-canônico. Verificação criptográfica nativa via `node:crypto` (ES256/ES384/ES512 IEEE P1363, RS256/RS384/RS512, PS256/PS384/PS512 e HS256/HS384/HS512), conferência estrita de janela temporal (`exp`/`nbf`/`iat`) e claims obrigatórias de negócio (ex.: `idempotency_key`, `amount`, `kid`).
    - `ota_validate_manifest` (`scripts/tools/ota_manifest.mjs`): Validação de conformidade OTA PWA e cache-busting. Checagem de integridade de `version.json`, sincronia estrita com `pubspec.yaml` (`X.Y.Z+YYYYMMDDNN`), regra monotônica 32-bit safe (`YYYYMMDDNN <= 2147483647`), headers anti-cache (`firebase.json`, `render.yaml`, Cloudflare `_headers`) para manifestos e `index.html`, e detecção de cache-busting em assets estáticos.
    - `flutter_compat_check` (`scripts/tools/flutter_compat.mjs`): Auditoria estática de código Flutter/Dart. Varredura de barrel adapter `material_compat.dart` (prevenindo colisões entre `material_ui` e `flutter/material`), regras estritas em `analysis_options.yaml` (`fatal_infos: true`), suporte a Edge-to-Edge (`SystemUiMode.edgeToEdge` + `SafeArea` interno a `Scaffold`) e contraste WCAG AA (>= 4.5:1) com tokens Prism S Neon (`#10B981`, `#06B6D4`, `#090D16`).
  - Registro de todas as ferramentas no servidor MCP central (`scripts/shapelab_brain_mcp.mjs`) e no plugin global `shapelab-os` (`v3.5.0`).
  - Suíte de testes automatizada JSON-RPC validando as novas tools com simulações reais de tokens HMAC, rejeição de algoritmos inseguros e auditoria nos repositórios dos produtos.


## [2.11.0] - 2026-11-24
### Adicionado
- **Preflight CI Gate nos Workflows GitHub Actions (Opção B):**
  - Implementação da CLI autônoma `scripts/ci_preflight_check.mjs` sem nenhuma dependência externa (Node.js nativo >= 18 ESM), auditando os 5 gates essenciais de segurança, RLS, versionamento e governança.
  - Suporte completo às flags `--strict`, `--threshold=<num>`, `--warn-only`, `--github-actions` (com emissão de anotações nativas `::error::` / `::warning::` e geração do relatório Markdown no `$GITHUB_STEP_SUMMARY`) e `--json`.
  - Refatoração do servidor MCP (`scripts/shapelab_brain_mcp.mjs`) para importar `auditPreflight` de `ci_preflight_check.mjs` como *Single Source of Truth (SSOT)*, eliminando mais de 350 linhas de duplicação.
  - Criação do template `templates/github_workflow_ci_preflight.yml` e integração do job `shapelab-preflight` nos workflows dos produtos (`B2B-personal-ia`, `ReformAI`, `Smart-EV-Hub`).
  - Refinamento de heurísticas para prevenir falsos positivos em testes adversariais (`alg: none`) e hosts de contêineres Docker locais (`db`, `postgres`, `localhost`).

## [2.10.0] - 2026-11-24
### Adicionado
- **Cockpit Visual do Fundador (MCP App SEP-1865 & Generative UI):**
  - Implementação da interface visual completa em `scripts/cockpit_app.html` e artefato standalone `shapelab_founder_cockpit.html` (Prism S Neon `#10B981` Emerald -> `#06B6D4` Cyan sobre Obsidian Canvas `#090D16`), com suporte total a Dual-Theme WCAG AA/AAA.
  - Painel interativo com 3 tabs principais:
    - *Visão Geral dos Produtos:* Cartões de métricas em tempo real (`B2B-personal-ia`, `ReformAI`, `Smart-EV-Hub`), badges de sincronia de submódulo (`ALIGNED` / `OUT_OF_SYNC`), versão do app extraída automaticamente de manifestos (`pubspec.yaml`, `pyproject.toml`, `package.json`), gauges de preflight audit (0-100) e atalhos de sincronização individual.
    - *Auditoria Preflight:* Inspeção aprofundada dos 5 gates de segurança (Anti-Takeover / Segredos, Isolamento RLS / Tenants, Versionamento Monotônico, Conexões Assíncronas HTTP/JWT, Governança `.shapelab`), com listagem detalhada de checks aprovados e falhas.
    - *Matriz de Vacinas & Polinização:* Visualização interativa da adoção de skills com busca textual por termos (`cbor`, `jws`, `asaas`, `ota`, etc.) e filtros por status (Todas, Ativas, Parciais, Pendentes).
- **Tool `brain_cockpit` & Recurso `ui://cockpit/app.html`:**
  - Exposição da tool nativa `brain_cockpit` no servidor MCP (`shapelab_brain_mcp.mjs`) com metadados UI (`resourceUri: "ui://cockpit/app.html"` e entrypoint `aux_pane: "ShapeLab Cockpit"`).
  - Suporte a leitura direta do recurso HTML via `resources/read` e retorno de `structuredContent` hidratado com cache inteligente TTL de 15s.
  - Bridge JSON-RPC bidirecional via `postMessage` permitindo ao Cockpit acionar `brain_sync_all` e `brain_audit_preflight` diretamente da UI.
- **Exportação Executiva:** Botão de exportação instantânea do status consolidado de governança e preflight para JSON.

### Alterado
- **Matriz de Adoção (`memory/PRODUCT_MATRIX.md`):** Atualizado status de sincronia dos 3 produtos para `.shapelab v2.10.0`.
- **Roteador `INDEX.md`:** Documentado o Cockpit Visual do Fundador e sua integração via MCP App no Side Pane.

## [2.9.0] - 2026-11-24
### Adicionado
- **MCP Resources (`brain://...`):** Exposição nativa de recursos no servidor MCP (`shapelab_brain_mcp.mjs` v2.0.0) sob o protocolo 2024-11-05 com allowlist estrita e proteção anti-traversal em duas camadas:
  - `brain://constitution`: Devolve `CORE_CONSTITUTION.md` (`text/markdown`).
  - `brain://brand/manifest`: Devolve `assets/brand/brand_manifest.json` (`application/json`).
  - `brain://matrix`: Devolve `memory/PRODUCT_MATRIX.md` (`text/markdown`).
  - `brain://tech-radar`: Devolve `memory/TECH_RADAR.md` (`text/markdown`).
  - `brain://lessons`: Devolve `memory/LESSONS_LEARNED.md` (`text/markdown`).
- **Nova Tool Operacional `brain_audit_preflight`:** Varredura local automatizada de conformidade (0-100 pts) validando ausência de segredos hardcoded mascarados, políticas de RLS no PostgreSQL/Supabase, conformidade de versionamento YYYYMMDDNN/SemVer, higiene assíncrona HTTP/JWT e sincronia de governança `.shapelab` + `brain_sync.ps1`.
- **Nova Tool Operacional `brain_sync_all`:** Sincronização paralela robusta via `child_process.execFile` (sem shell interpolation e com mutex contra concorrência) para atualização atômica de `.shapelab` e `scripts/brain_sync.ps1` em `B2B-personal-ia`, `ReformAI` e `Smart-EV-Hub`.
- **Blindagem Red-Team & Anti-DoS:** Validação estrita de caminhos (`isPathInside`), limites duros por arquivo (256 KB) e teto de arquivos (2000), teto de linha para prevenção de ReDoS e mascaramento automático de credenciais nos relatórios.
- **Versão do Plugin `shapelab-os`:** Atualizado para `v3.3.0` com suporte nativo a Resources e Tools operacionais de auditoria e sincronização.

## [2.8.1] - 2026-11-24
### Adicionado
- **Blindagem Anti-IDOR sob `service_role`:** Adicionada Seção 6 em `skills/backend/supabase_rls.md` documentando a prevenção do ponto cego do `service_role` (que ignora RLS do Postgres), com exigência de escopo explícito `.eq("tenant_id", caller_id)` em mutações, guardas server-side fail-closed e proteção contra sequestro cross-tenant de vínculos em checkout público.
- **Padrão Concorrência Durable Lease & Cota IA:** Documentação do padrão Durable Lease (`claim_token` UUID + TTL + RPC de liberação em falha transitória) para idempotência estrita de webhooks de pagamento (zero double-credit) e padrão *Reserve-Execute-Release* atômico para cotas de IA sem race condition.
- **Lições Aprendidas:** Registradas lições `LL-011` (Anti-IDOR sob `service_role` + Fail-Closed) e `LL-012` (Durable Lease & Reserva Atômica de Cota IA) em `memory/LESSONS_LEARNED.md`.

### Alterado
- **Matriz de Adoção (`memory/PRODUCT_MATRIX.md`):** Atualizado status do `ReformAI` para `.shapelab v2.8.0`, registrando cobertura de `auth_anti_takeover.md` (`_guard.ts` + PBKDF2 + `node-rbac-guard.ts`), `supabase_rls.md` (`D1 + Supabase PostGIS`) e entregas `P3.2`/`P3.3`/`P3.4`, e `Mr. Coach` atualizado para `v2.8.1`.

## [2.8.0] - 2026-11-24
### Adicionado
- **Nova Skill SRE:** `skills/sre/observability_crash_shield_and_backup.md` cobrindo Deep Healthcheck (`/health/live` desacoplado de dependências vs `/health/ready` paralelo com timeout de 2s), sanitização estrita de HTTP 500 com `correlation_id` e redator de segredos, Crash Shield global para Flutter/Web com anti-flood de telemetria e política de backup contínuo Supabase (PITR + dump diário criptografado com AES-256 e restore drill).
- **Nova Skill DevOps Cloud Run:** `skills/devops/cloud_run_stateless_cutover.md` padronizando deploy no Google Cloud Run na região `southamerica-east1` (São Paulo - conformidade LGPD e baixa latência), Dockerfile multi-stage com usuário non-root, graceful shutdown com captura de SIGTERM/SIGINT (dreno de requisições ativas até 9s) e estratégia Blue-Green Zero-Downtime com smoke test em `--tag=candidate` antes do corte de tráfego.
- **Nova Skill Segurança Fintech & JWS:** `skills/security/jws_terms_and_demo_isolation.md` especificando assinatura RFC 7515 Compact Serialization (ES256/HS256) para transações financeiras e consentimentos LGPD/termos de aceite, com rotação de chaves em duas fases por `kid`, blindagem contra key confusion/alg-none e isolamento estrito de contas `is_demo` (RLS imutável em FKs compostas, anti-bypass de faturamento e redirecionamento de notificações para `demo_notification_sink`).
- **Compatibilidade Multi-SDK Flutter & `--fatal-infos`:** Adicionada Seção 6 em `skills/ui/flutter_edge_to_edge.md` documentando Barrel Adapter `lib/core/ui/material_compat.dart` para interoperabilidade entre `package:flutter/material.dart` e `package:material_ui/material_ui.dart` (Dart ^3.8.0) e regras estritas para CI sem quebras.
- **Splash Prism S Zero-FOUC & Scaffolder:** Atualizada `skills/devops/versioning_and_ota_update.md` e `scripts/new_shapelab_saas.ps1` com `#shapelab-splash` instantâneo em `#090D16` com remoção no evento `flutter-first-frame` e `syncPwaThemeColor`.
- **Governança & Resiliência Git:** Criação de `.gitattributes` para normalização de quebras de linha (`eol=lf`), ajuste no `scripts/brain_doctor.ps1` para comparação justa de hashes ignorando variações CRLF/LF do Windows, e adição de `paths-ignore` FinOps nos workflows de CI/CD de `ReformAI` e `Smart-EV-Hub`.
- **Lições Aprendidas:** Registradas lições `LL-008` (SRE / Probes), `LL-009` (Cloud Run / Graceful Shutdown) e `LL-010` (JWS RFC 7515 / Demo Isolation) em `memory/LESSONS_LEARNED.md`.
- **Matriz de Adoção:** Atualizada `memory/PRODUCT_MATRIX.md` e `memory/TECH_RADAR.md` com as novas capacidades de produção.

## [2.7.0] - 2026-11-23
### Adicionado
- Lição `LL-007` em `memory/LESSONS_LEARNED.md` e nova seção **WebAuthn L3 / Passkeys (CBOR/COSE & Anti-Clonagem)** em `skills/security/auth_anti_takeover.md` (`v1.1.0`), cobrindo decodificação CBOR/COSE sem dependências externas, validação estrita de `rpIdHash`/origem/assinatura ECDSA, consumo atômico de desafios em banco e revogação automática por regressão de `signCount`.
- Atualização da `memory/PRODUCT_MATRIX.md` registrando adoção de Passkeys WebAuthn L3 em `ReformAI` (✅) e recomendação pendente para `B2B-personal-ia` e `Smart-EV-Hub` (⏳).

## [2.6.0] - 2026-11-23
### Adicionado
- **Inovação #3 (Zero-to-SaaS):** Scaffolder `scripts/new_shapelab_saas.ps1` gerando estrutura completa (FastAPI + Flutter Edge-to-Edge + Prism S + `.shapelab` + `update_version.dart`/`version.py` com `release_delta.json`).
- **Inovação #4 (`release_delta.json`):** Integração de extrator de delta de release em `shapelab-os v3.2.0` (`post_tool_observer.ps1` + `shapelab-brain-curator.md`) e `scripts/version.py --delta`.
- **Inovação #5 (Scanner de Vacinas):** `scripts/brain_vaccines.ps1` + workflow semanal `.github/workflows/vaccine_audit.yml` para auditoria automatizada de adoção nos repositórios.

## [2.5.0] - 2026-11-23
### Adicionado
- Suporte documentado ao servidor MCP nativo (`shapelab-brain` via `mcp_config.json` / `shapelab_brain_mcp.mjs`) e ao Firewall preventivo `PreToolUse` (`pre_tool_firewall.ps1`) do plugin `shapelab-os v3.1.0`.
- Atualização da `memory/PRODUCT_MATRIX.md`: `Smart-EV-Hub` atualizado com `versioning_and_ota_update.md` (`update_version.dart` + `version.py` + `initAssetCacheGuard`) e `B2B-personal-ia` (`shapelab.ia.br`) + `Smart-EV-Hub` atualizados com identidade oficial **Prism S** (`shapelab_brand_identity.md`).

## [2.4.0] - 2026-11-23
### Adicionado
- Matriz viva de adoção e polinização cruzada: `memory/PRODUCT_MATRIX.md`.
- Diagnóstico automatizado e sincronizador multi-produto: `scripts/brain_doctor.ps1`.
- Rubrica Quantitativa de Promoção (`0–10`, corte `>= 7`) e integração com os Lifecycle Hooks (`SessionStart`, `PostToolUse`, `Stop`) do plugin `shapelab-os v3.0.0` + 5º subagente `shapelab-brain-curator` em `memory/BRAIN_EVOLUTION_PROTOCOL.md`.

### Alterado
- `INDEX.md`, `CORE_CONSTITUTION.md`, `README.md` e `shapelab_brain_blueprint.md` atualizados para a arquitetura de auto-aprendizado contínuo por versão/commit (`v2.4.0` / `shapelab-os v3.0.0`).

## [2.3.0] - 2026-11-22
### Adicionado
- Identidade visual oficial **Prism S** com efeito neon (`#10B981` → `#06B6D4` sobre `#090D16`): assets oficiais `assets/brand/shapelab_logo_prism_s.png` e `assets/brand/shapelab_banner_prism_s.png`.
- Especificação de marca legível por humanos e modelos de IA: `skills/brand/shapelab_brand_identity.md` e manifesto estruturado `assets/brand/brand_manifest.json` para aplicação em `shapelab.ia.br`, páginas web, PWA e apps Flutter.
- Banner oficial aplicado no `README.md`.

### Alterado
- Migração das referências do plugin global de `cleudson-devkit` para **`shapelab-os`** (`ShapeLab OS`) no `INDEX.md`, `README.md`, `ADR-001` e `shapelab_brain_blueprint.md`.

## [2.2.1] - 2026-11-22
### Adicionado
- Workflow `.github/workflows/release.yml` para validar incremento SemVer de `VERSION` + presença de seção correspondente no `CHANGELOG.md` em PRs/pushes na `main`, criando automaticamente a tag `vX.Y.Z` e publicando a GitHub Release.
- Trava de versionamento no modo `contribute` de `scripts/brain_sync.ps1` e `scripts/brain_sync.sh`, bloqueando envios que alterem `skills/`, `agents/`, `memory/` ou `CORE_CONSTITUTION.md` sem incremento válido de `VERSION` e entrada no `CHANGELOG.md`.

## [2.2.0] - 2026-11-22
### Adicionado
- Nova skill oficial `skills/devops/versioning_and_ota_update.md` (unificando versionamento monotônico `YYYYMMDDNN`, anti-cache `initAssetCacheGuard`, detector OTA `PwaUpdateWrapper`, GC do Firebase Hosting e `SemVer+build.<run>.<sha>` para backends).
- Seção 5 (*Versionamento & Rastreabilidade*) e Seção 6 (*Evolução Contínua do Brain*) no `CORE_CONSTITUTION.md`.
- Aprendizado `LL-006` em `memory/LESSONS_LEARNED.md` e entrada de Versionamento/OTA no `memory/TECH_RADAR.md`.
- Mecanismo completo de autoatualização: `memory/BRAIN_EVOLUTION_PROTOCOL.md`, `VERSION`, `CHANGELOG.md`, `scripts/brain_sync.ps1`, `scripts/brain_sync.sh`, `templates/github_workflow_brain_sync.yml` e `templates/AGENTS_brain_block.md`.

## [2.1.0] - 2026-11-22
### Adicionado
- Adaptação do blueprint para a realidade dos projetos `B2B-personal-ia` (Mr. Coach), `ReformAI`, `Smart-EV-Hub` e `Tattoo SaaS`, integrando aos subagentes do `cleudson-devkit`.
- Skills de produção: `asaas_split.md` (BCB 4893), `auth_anti_takeover.md`, `flutter_edge_to_edge.md`, `supabase_rls.md` e `whatsapp_dual_channel.md`.
- Inicialização da árvore de diretórios, `INDEX.md`, `CORE_CONSTITUTION.md`, `agents/*`, `memory/*` (`LL-001` a `LL-005`, `ADR-001`) e `templates/*`.

## [2.0.0] - 2026-11-22
### Adicionado
- Especificação inicial do blueprint `shapelab_brain_blueprint.md` (Shapelab Agent OS).
