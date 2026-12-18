# Skill: Integração Growth Core (Telemetria & Escala HMAC-SHA256)

## Objetivo
Conectar todos os produtos da ShapeLab ao motor central **Growth Core** (`https://growth-core.shapelab.ia.br`) de forma **não bloqueante**, **idempotente** e **autenticada via HMAC-SHA256**, permitindo funis de ativação, retenção, diagnóstico semanal e automação de crescimento sem custo extra de infraestrutura.

## Contrato Oficial (`POST /v1/events`)
- **Endpoint:** `https://growth-core.shapelab.ia.br/v1/events`
- **Headers Obrigatórios:**
  - `Content-Type: application/json`
  - `X-Product-Id: <product_id_kebab_case>` (ex.: `mecanic-saas`, `B2B-personal-ia`)
  - `X-Timestamp: <unix_epoch_seconds>`
  - `X-Signature: <hex_hmac_sha256("${timestamp}.${rawBody}", GROWTH_CORE_HMAC_SECRET)>`
- **Payload Mínimo:**
  ```json
  {
    "event_id": "uuid-v4-ou-chave-idempotente",
    "event_name": "user.activated",
    "tenant_id": "tenant-uuid",
    "user_id": "user-uuid",
    "occurred_at": "2026-12-17T23:30:00Z",
    "properties": { "plan": "pro", "source": "app" }
  }
  ```

## Regras Inegociáveis
1. **Fail-Safe / Non-Blocking:** O envio para o `growth-core` nunca pode quebrar ou atrasar a resposta ao usuário final (`try/catch` + timeout curto `<= 2500ms` + `waitUntil` em Workers ou `asyncio.create_task` em FastAPI).
2. **Zero Segredos no Cliente:** `GROWTH_CORE_HMAC_SECRET` só pode residir em variáveis de ambiente/Secrets do backend (Workers Secrets, Cloud Run, Fastify `.env`), nunca em código Flutter/Web público.
3. **Opt-Out Silencioso em Dev:** Se `GROWTH_CORE_HMAC_SECRET` não estiver definido em desenvolvimento local, o SDK deve apenas retornar `{ skipped: true }` sem lançar exceção.
4. **Cadastro de Manifesto (`PUT /v1/products/:id/manifest`):** Todo produto integrado deve possuir manifesto registrado no `growth-core` com seus eventos-chave e metas de ativação.
