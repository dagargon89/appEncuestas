---
id: "05"
titulo: "Contrato de API y Webhooks"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 05 — Contrato de API y Webhooks

> **Nota de ciclo de vida:** Este contrato entra a Fase 1 para validación temprana y será congelado (`estado: congelado`) en el cierre del Gate G1.

## 1. Endpoints Públicos (Renderizador de Encuestas)

| Método | Ruta | Propósito |
| :--- | :--- | :--- |
| `GET` | `/api/public/instruments/{slug}` | Obtiene `schema_snapshot` de la versión activa y `theme_config`. Valida `token` si `require_token = true`. |
| `POST` | `/api/public/instruments/{slug}/events` | Registra evento de embudo (`view`, `start`, `page_view`, `block_dropoff`). |
| `POST` | `/api/public/submissions` | Inicia sesión de respuesta y devuelve `session_token`. |
| `PATCH` | `/api/public/submissions/{session_token}` | Guardado parcial de `answers_raw` y `telemetry`. |
| `POST` | `/api/public/submissions/{session_token}/files` | Sube archivo adjunto validado y devuelve referencia `file_id`. |
| `POST` | `/api/public/submissions/{session_token}/complete` | Finaliza el envío, calcula `answers_coded` y `computed_scores`, y dispara procesamiento en cola. |

## 2. Payload de Webhook (`submission.completed`)

Cabecera obligatoria: `X-Webhook-Signature: sha256=<hmac_hex>`

```json
{
  "event": "submission.completed",
  "instrument_id": "00000000-0000-0000-0000-000000000001",
  "version_number": 1,
  "submission_id": "00000000-0000-0000-0000-000000000099",
  "completed_at": "2026-12-09T18:00:00Z",
  "answers_coded": {
    "DEM_EDAD": 32,
    "ITEM_01": 4,
    "ITEM_02_INV": 2
  },
  "computed_scores": {
    "DIM_BURNOUT": 3.0
  },
  "quality_flags": []
}
```
