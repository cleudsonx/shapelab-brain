# ShapeLab — Matriz de Adoção de Skills & Polinização Cruzada (`PRODUCT_MATRIX`)

Esta matriz acompanha em tempo real quais capacidades do `shapelab-brain` já estão implantadas em cada produto da **Shapelab (`shapelab.ia.br`)**, permitindo identificar imediatamente lacunas técnicas ("vacinas pendentes") e oportunidades de reuso.

## 1. Status de Sincronia do `.shapelab` por Produto
| Produto Comercial | Diretório / Repo | Versão `.shapelab` | Sync Automático | CI/Deploy Principal |
| :--- | :--- | :--- | :--- | :--- |
| **Mr. Coach** | `B2B-personal-ia` | `v2.20.19` | `brain_sync.ps1` + `.github/workflows/brain_sync.yml` | Firebase Hosting + Cloud Run (`southamerica-east1`) |
| **ReformAI** | `ReformAI` | `v2.20.19` | `brain_sync.ps1` + `.github/workflows/brain_sync.yml` | Cloudflare Pages/Workers + Docker + GH Actions Preflight Resiliente |
| **Smart EV Hub** | `Smart-EV-Hub` | `v2.20.19` | `brain_sync.ps1` + `.github/workflows/brain_sync.yml` | FastAPI + Flutter BLE/HIL |
| **Mecanic Lab** | `mecanic-saas` | `v2.20.19` | `brain_sync.ps1` + `ci_preflight.yml` | Flutter Web + Cloudflare Workers + D1 |
| **Sind Shape** | `sindico-saas` | `v2.20.19` | `brain_sync.ps1` + `ci_preflight.yml` | Flutter Web + Cloudflare Workers + D1 + R2 |
| **Pet Loop** | `petloop-saas` | `v2.20.19` | `brain_sync.ps1` + `ci_preflight.yml` | Next.js 15 + Fastify + Supabase + R2 |
| **Oráculo Virtual** | `oraculo-virtual` | `v2.20.19` | `brain_sync.ps1` | Cloudflare Workers + Cloud Run + Supabase |
| **Growth Core** | `growth-core` | `v2.20.19` | `brain_sync.ps1` + `ci_preflight.yml` | Cloudflare Workers + D1 Edge API |
| **Ecossistema Neural** | `eco-neural` | `v0.4.0` *(SPEC v3.1)* | Reuso `growth-core-db` (`eco_*`) | Cloudflare Workers + Apex Router + R2 + Queues |
| **Tattoo SaaS** | `tattoo-saas` *(Planejado)* | — | Via scaffolding inicial | A definir |

---

## 2. Adoção de Skills Oficiais (`skills/`)

Legenda: ✅ Em produção / ativo | 🟡 Parcial / em evolução | ⏳ Pendente (vacina recomendada) | ➖ Não aplicável

| Skill Oficial (`shapelab-brain`) | `B2B-personal-ia` (Mr. Coach) | `ReformAI` | `Smart-EV-Hub` | `mecanic-saas` (Mecanic Lab) | `sindico-saas` (Sind Shape) | `petloop-saas` (Pet Loop) | `oraculo-virtual` (Oráculo Virtual) | `growth-core` (Growth Core) | `eco-neural` (Ecossistema Neural) | `tattoo-saas` (Planejado) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `skills/payments/asaas_split.md` (BCB 4893 + JWS + WORM) | ✅ Origem | ✅ (Asaas + Escrow) | 🟡 (Dual-Gateway Asaas + Efí) | ⏳ Pendente | ⏳ Pendente | ✅ (Asaas v3 + BCB 4893) | ➖ (N/A) | ✅ (Webhooks Asaas/Stripe + WORM) | ➖ (N/A) | ⏳ Planejado |
| `skills/security/auth_anti_takeover.md` (Guards, PBKDF2/Argon2, AAL2) | ✅ Origem | ✅ (`_guard.ts` + PBKDF2 + `node-rbac-guard.ts` \| P3.2/P3.3/P3.4) | 🟡 (RBAC B2B2C) | ✅ (Workers Auth + D1) | 🟡 (Workers Edge RBAC) | 🟡 (Fastify + Next.js) | ✅ (Firebase + RBAC/ACL Fail-Closed) | ✅ (RBAC + HMAC-SHA256) | 🟡 (SPEC v3.1) | ⏳ Planejado |
| `skills/security/auth_anti_takeover.md#6` (WebAuthn L3 Passkeys CBOR/COSE + `signCount`) | ⏳ Pendente (AAL2 Passkeys) | ✅ (`cbor-webauthn` + D1) | ✅ (`webauthn_service.py` + Migration `006`) | ⏳ Pendente | ⏳ Pendente | ⏳ Pendente | ➖ (OAuth Google) | ➖ (N/A) | ➖ (N/A) | ⏳ Planejado |
| `skills/ui/flutter_edge_to_edge.md` (Edge-to-Edge + Dual-Theme WCAG) | ✅ Origem | ➖ (Web/Edge) | 🟡 (Flutter Cockpit) | ✅ (Flutter Web + Mobile \| 360px AppShell) | ✅ (Flutter Web + PWA) | ➖ (Next.js + Tailwind) | ➖ (Next.js/vinext + Tailwind) | ➖ (Edge API/Cockpit) | ➖ (Edge/SPEC) | ⏳ Planejado |
| `skills/backend/supabase_rls.md` (Multi-tenant RLS + Storage LGPD) | ✅ Origem | 🟡 (D1 + Supabase PostGIS \| P3.2/P3.3/P3.4) | 🟡 (Multi-Actor B2B2C) | ✅ (Multi-tenant D1 Pool) | ✅ (D1 + R2 Isolado) | ✅ (Supabase RLS + R2 Privado) | ✅ (Supabase pgvector + R2 + ACL Pré-Ranking) | ✅ (D1 Multi-Tenant + LGPD) | ✅ (Namespace `eco_*` D1 + R2) | ⏳ Planejado |
| `skills/growth/whatsapp_dual_channel.md` (Meta Cloud + Evolution) | ✅ Origem | ✅ (Notificações WA) | ✅ (`whatsapp_dual_channel.py` Meta + Evolution) | ⏳ Pendente | 🟡 (Copiloto WA RAG) | ⏳ Pendente | ➖ (N/A) | ✅ (`whatsapp-dual.ts`) | ➖ (N/A) | ⏳ Planejado |
| `skills/growth/growth_core_integration.md` (HMAC Telemetry + `/v1/events`) | ✅ (`register-direct`) | ✅ (`govbr/login`) | ✅ (`b2b2c/claim`) | ✅ (`signup-tenant`) | ✅ (`auth/register`) | ✅ (`trackTutorSignup`) | ✅ (`lgpd-accept`) | ✅ Origem (`/v1/events` + `/v1/sentinel/ingest`) | ➖ (N/A) | ✅ (Starter Padrão) |
| `skills/devops/versioning_and_ota_update.md` (`YYYYMMDDNN` + `SemVer+SHA`) | ✅ Origem (Flutter/PWA) | ✅ Origem (`version.py`) | ✅ (`update_version.dart` + `version.py`) | ✅ (`YYYYMMDDNN` + `pubspec.yaml` + PWA Install UX) | ✅ (`YYYYMMDDNN`) | ✅ (`YYYYMMDDNN`) | ✅ (SW Cache v3 + SemVer API) | ✅ (`APP_VERSION` + SemVer) | 🟡 (`v0.4.0`) | ⏳ Planejado |
| `skills/brand/shapelab_brand_identity.md` (House of Brands + Endosso Rodapé/Lojas) | ✅ (Brand Própria Mr. Coach + Endosso Rodapé/Lojas) | ✅ (Brand Própria LC 214 + Endosso Rodapé) | ✅ (Brand Própria EV B2B2C + Endosso Rodapé/Lojas) | ✅ (Brand Própria Mecanic Lab + Endosso Rodapé) | ✅ (Brand Própria Sind Shape + Endosso Rodapé) | ✅ (Brand Própria Pet Loop + Endosso Rodapé) | ✅ (Brand Aurora Editorial Oráculo Virtual) | ✅ (ShapeLab Venture Builder) | 🟡 (SPEC v3.1) | ⏳ Planejado |
| `skills/sre/observability_crash_shield_and_backup.md` (Deep Health + HTTP 500 Shield) | ✅ (Deep Ready + Cache Probe + Crash Shield) | 🟡 (Healthcheck) | 🟡 (Deep Ready / Crash Shield) | 🟡 (Workers Health) | 🟡 (Workers Health) | 🟡 (Fastify Health + BullMQ) | 🟡 (Observabilidade JSON + Retry/Auto-Heal) | ✅ (Watchdog + Sentinel Ingest + WORM) | 🟡 (SPEC v3.1) | ⏳ Planejado |
| `skills/devops/cloud_run_stateless_cutover.md` (Cloud Run `southamerica-east1` + Blue-Green) | ✅ (Cloud Run Blue-Green + `exec uvicorn` + CF Worker) | 🟡 (Docker OCI) | ✅ (Cloud Run Deploy) | ➖ (Cloudflare Workers) | ➖ (Cloudflare Workers) | ➖ (Next.js + Node 22) | ✅ (Cloud Run `southamerica-east1`) | ➖ (Cloudflare Workers) | ➖ (Cloudflare Workers) | ⏳ Planejado |
| `skills/security/jws_terms_and_demo_isolation.md` (JWS RFC 7515 + Isolamento Demo RLS) | ✅ (Asaas Split JWS) | 🟡 (Escrow JWS) | 🟡 (Passaporte WORM) | ✅ (Demo Isolada D1) | ⏳ Pendente | ✅ (WORM Ledger) | 🟡 (WORM `audit_logs` + LGPD) | ✅ (WORM `worm_audit_log`) | ✅ (WORM `node:sqlite`) | ⏳ Planejado |
| `skills/ui/developer_terminal_widget.md` (macOS Terminal Widget + Live Snippets) | ⏳ Pendente (Webhooks WA) | ✅ Origem (`portal_desenvolvedor.html`, `landing_page_reformai.html`, `onboarding_reformai.html`) | ✅ (`mobile/web/developers/` Prism S) | ➖ (N/A) | ➖ (N/A) | ➖ (N/A) | ➖ (N/A) | ➖ (N/A) | ➖ (N/A) | ⏳ Planejado |
| `skills/ai/token_finops_high_leverage.md` (Token FinOps Gemini 4 Pro + Context Engineering) | ✅ (Plugin `shapelab-os`) | ✅ (Plugin `shapelab-os`) | ✅ (Plugin `shapelab-os`) | ✅ (Plugin `shapelab-os`) | ✅ (Plugin `shapelab-os`) | ✅ (Plugin `shapelab-os`) | ✅ Origem (Clone 0-Token + FinOps RAG) | ✅ (Free Tier D1/Workers + Gemini) | ✅ (D1 Compartilhado Free Tier) | ⏳ Planejado |

---

## 3. Como Manter Esta Matriz Atualizada
1. Sempre que uma skill for portada para outro produto (ex: aplicar `versioning_and_ota_update.md` no `Smart-EV-Hub` ou aplicar `shapelab_brand_identity.md` no portal `shapelab.ia.br`), atualize a célula correspondente de ⏳/🟡 para ✅.
2. Atualizações apenas em `memory/PRODUCT_MATRIX.md` contam como incremento **`PATCH`** no `VERSION` do `shapelab-brain`.
