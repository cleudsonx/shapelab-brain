---
name: auth-anti-takeover
description: >-
  Blindagem completa de autenticação e autorização contra account takeover, role injection, força bruta,
  vazamento de credenciais e exposição de endpoints/telas internas. Use ao auditar ou implementar login,
  cadastro, checkout público, hashing (PBKDF2/Argon2id), rate limiting/lockout, guards RBAC (FastAPI/Edge) e isolamento multi-tenant.
---

# Blindagem Contra Account Takeover e Elevação de Privilégios

Use esta skill para auditar e implementar fluxos de login, cadastro, checkout público, hashing de senhas, proteção anti-força bruta, gestão de sessões e controle RBAC em APIs, Edge Workers e interfaces internas.

## Regras de Segurança

1. **Proteção de Contas Existentes e `checkout_nonce` em Fluxos Públicos:**
   - Ao processar cadastro simplificado, fatura ou checkout público, verifique se o e-mail ou telefone já pertence a um usuário cadastrado.
   - **NUNCA** sobrescreva a senha, a role (`trainer`, `admin`) ou os metadados sensíveis do usuário existente por dados vindos de uma requisição anônima.
   - Retorno de tokens/credenciais pós-checkout (polling público) deve ser protegido por `checkout_nonce` criptográfico de **uso único** com expiração curta, nunca expondo sessão livremente por ID de fatura.

2. **Isolamento de Contas Sintéticas / Automação:**
   - Contas criadas para mensageria automatizada (`wa_*`, `aluno_*`, `bot_*`, `*.internal`) jamais devem herdar papéis administrativos (`admin`, `is_admin=True`, `is_vip=True`).
   - Rotinas de startup e guards devem auditar/bloquear a base e revogar privilégios caso detectada anomalia.

3. **MFA Escalável (AAL2) e Sessões por Dispositivo:**
   - Rotas de alto privilégio (administração da plataforma, gestão de carteira/saques, contexto profissional/trainer) exigem nível de autenticação reforçado (**AAL2 / OTP multicanal**).
   - Implemente rastreamento por `device_id` (`X-Device-Id`) com capacidade de revogação remota (*kill-switch* de sessão).
   - Todo logout ou revogação deve invalidar a sessão no servidor/banco (`DELETE` ou `revoked_at` / `sessions_revoked_before`), nunca apenas limpar o armazenamento local do cliente.

4. **Criptografia de Senhas (Argon2id / PBKDF2-HMAC-SHA256):**
   - Quando gerenciar senhas diretamente (sem BaaS como Supabase Auth/GoTrue), é **proibido** armazenar/validar com hash rápido em passada única (`SHA-256`/`MD5`) ou manter senhas/chaves em texto claro no código.
   - Utilize **Argon2id** (preferencial em backends Python/Node) ou **PBKDF2-HMAC-SHA256** nativo da Web Crypto API (em Edge Workers/Zero-Dependências):
     - **Salt:** aleatório por usuário via CSPRNG (mínimo **16 bytes / 128 bits**).
     - **Iterações (PBKDF2):** mínimo **100.000 iterações** (compatível com limites de CPU de Edge Workers e diretrizes OWASP/NIST).
     - **Armazenamento versionado:** `pbkdf2_sha256$<iteracoes>$<saltHex>$<hashHex>`.
   - **Comparação em tempo constante (*Constant-Time*):** compare byte a byte (`hmac.compare_digest` em Python ou XOR acumulador `diff |= a[i] ^ b[i]` em JS/TS) para mitigar *timing attacks*.
   - **Migração Zero-Downtime (*Lazy Rehash*):** se a conta usar formato legado, valide uma única vez no login e re-hash imediatamente para o padrão atual antes de retornar `200 OK`.

5. **Defesa Anti-Força Bruta, Rate Limiting e Anti-Enumeração:**
   - **Normalização & Limite de DoS:** normalize apenas o identificador (`email.trim().toLowerCase()`); nunca altere a senha, e limite o tamanho máximo (ex.: `256` caracteres) antes de derivar hash ou validar OTP.
   - **Contagem por chave dupla:** contabilize falhas de login/OTP por `(identificador)` e por `(IP)` (ex.: `CF-Connecting-IP` / `X-Forwarded-For` confiável) em Redis, KV ou banco com janela móvel (ex.: 15 minutos).
   - **Lockout & Backoff:** após **5 tentativas inválidas**, retorne `HTTP 429 Too Many Requests` com header `Retry-After` até expirar o bloqueio.
   - **Respostas uniformes:** em falhas de autenticação (`401`), devolva sempre mensagem genérica única (*"Credenciais inválidas ou acesso não autorizado."*) sem revelar se o e-mail/telefone existe na base.
   - **Auditoria imutável:** registre `LOGIN_SUCCESS`, `LOGIN_FAILED`, `BRUTE_FORCE_LOCKOUT` e `SESSION_REVOKED` em trilha de auditoria.

6. **Proteção Efetiva de Endpoints, RLS e Telas Internas (Defense-in-Depth & Fail-Closed):**
   - **Proibido *Security by Obscurity*:** esconder botões na UI ou depender de `localStorage` não protege rotas nem APIs. Trate todo endpoint não explicitamente público como protegido por padrão (*fail-closed*).
   - **Guard Centralizado no Servidor:**
     - **FastAPI / Backend:** utilize dependências explícitas (`Depends(get_current_user)`, `Depends(get_current_trainer)`, `Depends(get_current_admin)`) validando JWT, revogação de sessão, `role`/`capabilities` e `AAL2`.
     - **Edge Workers:** todas as rotas privadas devem invocar um único guard (`_guard.ts`) recebendo o contexto completo (`{ request, env, ctx }`, inclusive downloads e PDFs), exigindo `Authorization: Bearer <token>` sem fallback de segredos hardcoded.
     - Responda sempre `401 Unauthorized` (sem sessão válida) ou `403 Forbidden` (sem permissão).
   - **Isolamento Multi-Tenant (Backend + RLS):**
     - Recursos criados ou consultados devem vincular o proprietário (`trainer_id`, `client_id`, `owner_user_id` ou `organization_id`) e filtrar consultas pela identidade autenticada (reforçado por políticas **RLS** no PostgreSQL quando aplicável).
   - **Blindagem de Telas Internas no Frontend / Web:**
     - Telas restritas (Backoffice, Admin, Dados Financeiros, Entregáveis Pagos) não devem embutir dados confidenciais no bundle/HTML inicial e só devem consultar dados após validar sessão no servidor (`/auth/me` ou equivalente).
     - Para rotas web administrativas ou internas indexáveis, incluir `<meta name="robots" content="noindex, nofollow" />` e `Disallow:` no `robots.txt`.

## Checklist de Verificação

- [ ] Nenhuma senha, variante alternativa ou chave administrativa padrão hardcoded em código-fonte.
- [ ] Fluxos de checkout público protegem contas existentes contra sobrescrita e usam `checkout_nonce` de uso único.
- [ ] Contas sintéticas (`wa_*`, `aluno_*`, `*.internal`) bloqueadas de qualquer elevação para `admin`.
- [ ] Senhas gerenciadas localmente derivadas em `Argon2id` ou `pbkdf2_sha256$100000$...` com salt CSPRNG (≥ 16 bytes), comparação *constant-time* e *lazy rehash* ativo (ou delegadas integralmente ao Supabase Auth/GoTrue).
- [ ] Proteção anti-força bruta retornando `429` + `Retry-After`, sem enumeração de contas (`401` uniforme).
- [ ] Guard centralizado no servidor (`Depends(...)` ou `_guard.ts` com `env`) aplicado a todas as rotas privadas, com isolamento multi-tenant / RLS.
- [ ] Logout/revogação invalida a sessão no servidor (`device_id` / `sessions_revoked_before`) e eventos de segurança são gravados na trilha de auditoria.
