---
id: "01"
titulo: "Especificación de Requisitos de Software (SRS)"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 01 — Especificación de Requisitos de Software (SRS)

## 1. Requisitos Funcionales (RF)

| ID | Objetivo | Descripción | Prioridad |
| :--- | :---: | :--- | :--- |
| **RF-01** | OBJ-01 | El sistema debe gestionar espacios de trabajo (`workspaces`) y asignar roles RBAC (`owner`, `editor`, `analyst`, `auditor`) a los usuarios. | Debe |
| **RF-02** | OBJ-01 | El constructor debe ofrecer un editor por bloques basado en Tiptap con atajos Markdown y menú de comandos `/` para insertar contenido y preguntas. | Debe |
| **RF-03** | OBJ-01 | El esquema del instrumento debe soportar bloques contenedores (`page_break`, `group` con aleatorización de hijos) y matrices (`question_matrix`) con `variable_code` por fila. | Debe |
| **RF-04** | OBJ-02 | El sistema debe permitir definir dimensiones, ponderaciones e ítems invertidos (`is_reversed`), calculando automáticamente los puntajes agregados. | Debe |
| **RF-05** | OBJ-02 | El motor lógico debe evaluar reglas condicionales (`AND`/`OR`), limpiar valores al ocultar (`clear_value_on_hide`) y soportar *answer piping* con valor de respaldo. | Debe |
| **RF-06** | OBJ-02 | Al publicar un instrumento, el sistema debe validar integridad de variables, compilar el `codebook_snapshot` y crear una versión inmutable en `instrument_versions`. | Debe |
| **RF-07** | OBJ-03 | El renderizador público debe soportar guardado parcial mediante `session_token` y registro de latencia por bloque en `telemetry`. | Debe |
| **RF-08** | OBJ-03 | El sistema debe generar lotes de tokens anónimos (`respondent_tokens`) con `subject_hash` y `wave` para estudios longitudinales. | Debe |
| **RF-09** | OBJ-02 | Al completarse un envío, el backend debe almacenar `answers_raw`, `answers_coded` y `computed_scores`, y aplanar los datos hacia `submission_answers` vía Queue. | Debe |
| **RF-10** | OBJ-02 | El sistema debe exportar un paquete ZIP con `datos_codificados.csv`, `datos_etiquetados.csv` y `codebook.csv`. | Debe |
| **RF-11** | OBJ-03 | El sistema debe permitir carga segura de archivos (`submission_files`) validando tipo MIME y tamaño, servidos solo por URLs firmadas. | Debe |
| **RF-12** | OBJ-04 | El sistema debe registrar eventos del embudo (`instrument_events`: `view`, `start`, `page_view`, `block_dropoff`, `complete`) y mostrar métricas de abandono. | Debería |
| **RF-13** | OBJ-04 | El sistema debe despachar webhooks firmados con `HMAC-SHA256` al completarse un envío, registrando intentos y respuestas en `webhook_deliveries`. | Debería |
| **RF-14** | OBJ-01 | El usuario puede personalizar colores, tipografías y bordes del instrumento mediante Design Tokens (CSS Variables). | Podría |
| **RF-15** | OBJ-01 | Soporte multi-idioma (`i18n`) por capa paralela de traducciones. | No-esta-vez |

## 2. Requisitos No Funcionales (RNF)

| ID | Categoría | Requisito | Métrica y Umbral Verificable |
| :--- | :--- | :--- | :--- |
| **RNF-01** | Rendimiento | Carga inicial rápida del renderizador público de encuestas. | Tiempo de carga interactiva (TTI) <= 1.5 s en conexión 4G para instrumentos de hasta 50 bloques. |
| **RNF-02** | Rendimiento | Respuesta fluida del motor de reglas condicionales en el cliente. | Evaluación completa de reglas y recálculo de variables <= 50 ms por interacción. |
| **RNF-03** | Seguridad | Protección de integridad en webhooks salientes. | 100 % de entregas incluyen cabecera `X-Webhook-Signature` válida con HMAC-SHA256. |
| **RNF-04** | Seguridad | Aislamiento de archivos adjuntos y control de acceso RBAC. | 0 accesos directos públicos a archivos; 100 % de rutas protegidas por Laravel Policies. |
| **RNF-05** | Confiabilidad | Integridad en el procesamiento asíncrono de respuestas. | Reintento automático de hasta 3 intentos en `ProcessSubmissionJob` y `DispatchWebhookJob` con registro en tabla de fallos. |
| **RNF-06** | Portabilidad | Compatibilidad con PostgreSQL administrado externo en producción. | 100 % de migraciones y consultas ejecutables en PostgreSQL 16+ sin extensiones propietarias locales. |
