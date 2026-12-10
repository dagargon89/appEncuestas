---
id: "00"
titulo: "Visión y Alcance"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 00 — Visión y Alcance

## 1. Propósito del Proyecto
Desarrollar una plataforma web para la creación, aplicación y análisis de encuestas e instrumentos de investigación con experiencia de escritura **Document-First** (bloques tipo Tally.so con atajos Markdown y comandos `/`), incorporando capacidades nativas para expertos: dimensiones psicométricas, codificación automática, diccionario de datos (Codebook), control de sesgos y seguimiento longitudinal anónimo.

## 2. Objetivos de Negocio y Producto
- **OBJ-01:** Reducir el tiempo de diseño de instrumentos complejos mediante un editor por bloques fluido con comandos slash (`/`) y propiedades estadísticas integradas.
- **OBJ-02:** Garantizar la integridad científica y analítica de los datos recolectados mediante versionado inmutable, doble almacenamiento (crudo + codificado numérico) y generación automática de Codebook.
- **OBJ-03:** Habilitar estudios longitudinales anónimos y control de calidad de datos mediante tokens únicos, telemetría de latencia y banderas de consistencia.
- **OBJ-04:** Mantener una arquitectura desacoplada y lista para evolucionar hacia encuestas adaptativas con IA en Fase 3 mediante PostgreSQL y webhooks firmados.

## 3. Alcance del MVP (v1)
### Incluido
- Gestión de espacios de trabajo (`workspaces`) con RBAC (`owner`, `editor`, `analyst`, `auditor`).
- Constructor visual por bloques en React + Tiptap (`content_markdown`, `page_break`, `group`, preguntas básicas, escalas Likert, `question_matrix` y `question_file`).
- Motor de lógica condicional, limpieza automática al ocultar (`clear_value_on_hide`), cálculos en vivo, inversión automática de ítems y *answer piping* con valor de respaldo.
- Publicación inmutable con compilación automática de `codebook_snapshot`.
- Guardado parcial (`session_token`), carga segura de archivos, tokens anónimos (`respondent_tokens`), embudo de abandono (`instrument_events`) y webhooks firmados (`HMAC-SHA256`).
- Exportación ZIP dual (`datos_codificados.csv`, `datos_etiquetados.csv` y `codebook.csv`).

### Excluido de v1 (Diferido a v2 / v3)
- Soporte multi-idioma (`i18n`) en etiquetas de preguntas (v2).
- Editor bidireccional de Markdown plano y vista de grafo lógico con React Flow (v2).
- Repreguntas dinámicas con LLM y clustering semántico con `pgvector` (v3).
