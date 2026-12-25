# Padrão: Edge Neural TTS com Cache KV e Fallback Local (`edge_tts_kv_fallback`)

- **Score de Generalização:** `9/10` (aplicável a todos os produtos Web/PWA com assistente flutuante: `ReformAI`, `3reinos`, `Mr. Coach`, etc.)
- **Origem:** `ReformAI` (`functions/api/v1/ai/prisma-tts.ts` + `prisma-assistant-widget.js`, commit `5188881`)
- **Dependência complementar:** `skills/ui/floating_companion_mascot.md`

---

## 1. Arquitetura em 2 Níveis (Graceful Degradation)

| Nível | Tecnologia | Custo | Comportamento |
| :--- | :--- | :--- | :--- |
| **Nível 2 (Primário)** | Edge Function (`/api/v1/ai/prisma-tts`) → Gemini `gemini-3.8-flash-lite-tts` (`POST /v1beta/interactions`) | **Free-Tier-First** (cache KV 30d torna *hits* custo R$ 0,00; *cache-miss* depende da cota Free/Paid da chave `GEMINI_API_KEY`) | Áudio WAV natural (`voice` em allowlist, ex.: `Kore`, `Puck`, `Aoede`) |
| **Nível 1 (Contingência)** | Browser `window.speechSynthesis` + `pickBestPtBrVoice()` | **R$ 0,00 sempre** | Fallback automático e silencioso em `503`, `429`, offline ou ausência de chave |

---

## 2. Regras Obrigatórias de Custo & Segurança (FinOps)

1. **Sanitização e teto de caracteres:** remover Markdown (`**`, `` ` ``, emojis, símbolos), expandir siglas (`p.p.` → `pontos percentuais`) e limitar a `650` caracteres antes do hash e da chamada TTS.
2. **Allowlist estrita de vozes:** aceitar somente vozes pré-definidas (`Set(['Kore', 'Puck', 'Aoede', 'Zephyr', 'Charon'])`), usando `Kore` como padrão.
3. **Cache persistente por SHA-256 no KV (`LEADS_KV`):**
   - Chave: `prisma_tts:v1:<voice>:<sha256(cleanText)>`
   - TTL: `30 dias` (`2592000s`)
   - Guardar o áudio somente se `b64Audio.length < 4_000_000` (respeitar limite de item do KV).
   - Responder com `X-TTS-Source: GEMINI_CACHE | GEMINI_LIVE` e `Cache-Control: public, max-age=86400`.
4. **Rate-limit por IP apenas em *cache-miss*:** proteger a cota Gemini (ex.: `12 req / 5 min` por IP) sem penalizar áudios já cacheados.
5. **Zero-Leak & Fallback Explícito:** nunca expor `GEMINI_API_KEY`. Quando ausente ou em erro upstream, retornar `HTTP 503` com `{ fallback: "browser_speech_synthesis" }`.
6. **Cache em memória no cliente:** usar `Map<cleanText, blobUrl>` na sessão para evitar até mesmo re-downloads durante o mesmo uso.

---

## 3. Payload REST de Referência (`v1beta/interactions`)

```json
{
  "model": "gemini-3.8-flash-lite-tts",
  "input": [
    {
      "type": "user_input",
      "content": [
        {
          "type": "text",
          "text": "<texto limpo>",
          "annotations": [
            {
              "type": "speech_metadata",
              "style": "calm, clear, confident Brazilian Portuguese advisor"
            }
          ]
        }
      ]
    }
  ],
  "response_format": { "type": "audio" },
  "generation_config": {
    "speech_config": [{ "voice": "Kore" }]
  }
}
```

- Extrair o último bloco `audio` em `steps[].content[].data` (where `step.type === 'model_output'`).
