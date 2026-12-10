---
id: "15"
titulo: "Privacidad y Protección de Datos"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 15 — Privacidad y Protección de Datos

Documento requerido por clasificación `C1 = true` (posible recolección de datos personales de terceros).

## 1. Anonimato por Diseño en Estudios Longitudinales
- Los participantes pueden recibir un `token_code` único asociado a un `subject_hash` irreversible (SHA-256 con sal del estudio).
- Esto permite cruzar resultados entre olas (`wave`: línea base vs. seguimiento) sin almacenar nombres, correos ni direcciones IP en la tabla `submissions`.

## 2. Minimización y Retención
- No se almacenan direcciones IP en claro en `submissions` ni en `instrument_events`.
- Cada Workspace define su política de retención; al eliminar un `instrument` o `submission`, el borrado en cascada elimina registros en `submission_answers` y dispara la limpieza de objetos físicos en `submission_files`.
