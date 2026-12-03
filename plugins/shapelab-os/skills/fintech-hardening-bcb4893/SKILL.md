---
name: fintech-hardening-bcb4893
description: Padrão arquitetural bancário para mutações financeiras atômicas, prevenção de double-spend, idempotência de webhooks e trilha de auditoria WORM (BCB 4893).
---

# Blindagem Financeira e Auditoria BCB 4893

Use esta skill para projetar ou auditar sistemas que manipulam dinheiro, carteiras, splits, faturas e webhooks de adquirentes/gateways.

## Pilares Arquiteturais

1. **Locks Pessimistas Anti-Double-Spend:**
   - Mutações de carteira e solicitações de saque devem executar sob bloqueio atômico (`SELECT ... FOR UPDATE` no banco relacional ou locks assíncronos in-memory com timeout).
   - Validação estrita de saldo não-negativo com precisão de centavos (`amount_cents`).

2. **Idempotência Estrita de Webhooks:**
   - Todo evento de gateway recebido deve ser registrado por ID único de evento (`event_id` ou hash do payload).
   - Eventos repetidos devem retornar HTTP 200 imediatamente sem duplicar crédito ou liquidação.

3. **WORM Ledger (Write Once, Read Many):**
   - Cada movimentação gera um registro em tabela imutável (`financial_audit_ledger`).
   - Cada bloco de registro calcula `entry_hash = SHA256(prev_hash + timestamp + payload)` formando uma blockchain leve de auditoria auditável e inviolável.

4. **Split de Pagamentos Seguro (JWS):**
   - Divisões de pagamento submetidas pelo frontend devem ser assinadas via JSON Web Signature (JWS) com chave privada do backend.
   - O backend recalcula e valida a assinatura antes de encaminhar à instituição pagadora.
