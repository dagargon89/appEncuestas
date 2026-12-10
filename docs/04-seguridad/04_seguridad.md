---
id: "04"
titulo: "Seguridad y Control de Acceso"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 04 — Seguridad y Control de Acceso

## 1. Matriz RBAC por Workspace

| Rol | Diseñar / Publicar | Tokens y Webhooks | Ver y Exportar Datos | Auditar Calidad | Administrar Miembros |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `owner` | Sí | Sí | Sí | Sí | Sí |
| `editor` | Sí | Sí | Sí | Sí | No |
| `analyst` | No | No | Sí | No | No |
| `auditor` | No | No | Sí | Sí | No |

## 2. Controles Técnicos Obligatorios
- **Autenticación y Sesiones:** Laravel Breeze / Fortify con sesiones HTTP-only, protección CSRF nativa de Inertia y hashing Bcrypt/Argon2id.
- **Archivos Adjuntos:** Validación estricta de MIME real (magic bytes), límite de tamaño configurado por bloque, almacenamiento en disco privado (S3/R2) y descarga exclusiva mediante URLs firmadas con expiración de 10 minutos.
- **Webhooks Salientes:** Firma criptográfica `HMAC-SHA256` del cuerpo JSON usando `webhook_endpoints.secret_key` enviada en la cabecera `X-Webhook-Signature`.
- **Rate Limiting:** Límites por IP y `session_token` en los endpoints públicos de envío y registro de eventos para mitigar abuso o bots.
