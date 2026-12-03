---
name: dual-channel-messaging
description: Arquitetura de mensageria com canal primário oficial e fallback automático com degradação graciosa para contingência.
---

# Mensageria Dual-Channel Resiliente

Use esta skill para projetar canais de comunicação (WhatsApp, Push, SMS, E-mail) que garantem entrega sem ponto único de falha.

## Padrão Arquitetural

1. **Canal Primário Oficial:**
   - Mensagens interativas com botões nativos, componentes visuais ricos e alta taxa de entrega (ex: Meta Cloud API Oficial com limite de 20 caracteres por botão).
2. **Graceful Degradation (Fallback):**
   - Caso o canal primário oscile, caia ou o destinatário não suporte o componente nativo, o motor formata os botões automaticamente em opções numéricas em texto puro (ex: `*1* - Opção A`).
   - O payload original adiciona a flag `interactive_degraded: true` para indicar o modo de contingência.
3. **Multi-instância e Roteamento de Menor Custo:**
   - Se o remetente específico estiver offline, roteie transparentemente pela instância da plataforma para que o usuário final não fique sem a notificação.
