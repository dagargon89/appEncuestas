---
id: "07"
titulo: "Plan de Sprints"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 07 — Plan de Sprints (MVP v1)

Cada iteración requiere 100 % de sus casos de prueba en estado `PASS` antes de iniciar la siguiente.

| Sprint | Objetivo Principal | Entregables Clave | CPs Asociados |
| :--- | :--- | :--- | :--- |
| **Sprint 1** | Cimientos, BD y RBAC | Proyecto Laravel + Inertia + React + PostgreSQL, migraciones completas, modelos UUID/JSONB y Policies RBAC. | CP-01 |
| **Sprint 2** | Constructor Tipo Tally | Editor Tiptap con comandos `/`, nodos de preguntas, `group`, `question_matrix` e inspector lateral experto. | CP-02, CP-03 |
| **Sprint 3** | Publicación y Motor Lógico | `InstrumentPublisherService`, compilador de Codebook, renderizador público, lógica condicional, piping y scoring. | CP-04, CP-05, CP-06 |
| **Sprint 4** | Datos, Archivos y Paneles | Guardado parcial, carga segura de archivos firmados, lotes de `respondent_tokens` y `ProcessSubmissionJob`. | CP-07, CP-08, CP-09, CP-11 |
| **Sprint 5** | Analítica, Embudo y Webhooks | Dashboard de embudo (`instrument_events`), exportación ZIP dual y despachador de webhooks HMAC-SHA256. | CP-10, CP-12, CP-13 |
