---
id: "06"
titulo: "Plan de Pruebas y Trazabilidad"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 06 — Plan de Pruebas y Trazabilidad

Todo requisito funcional (`RF-`) con prioridad `Debe` cuenta con al menos un caso de prueba (`CP-`) verificable.

## 1. Matriz de Casos de Prueba

| ID | RF Cubierto | Escenario de Prueba | Criterio de Aceptación | Sprint |
| :--- | :---: | :--- | :--- | :---: |
| **CP-01** | RF-01 | Usuario `analyst` intenta editar un instrumento del workspace. | Backend responde `403 Forbidden`; solo `owner` y `editor` pueden modificar. | Sprint 1 |
| **CP-02** | RF-02 | Insertar bloques mediante comando `/` y atajos Markdown en Tiptap. | El JSON resultante en `draft_schema` contiene los nodos válidos con UUID único. | Sprint 2 |
| **CP-03** | RF-03 | Crear `group` aleatorizable y `question_matrix` con 3 filas. | Cada fila conserva su `variable_code` único y el renderizador permuta el orden correctamente. | Sprint 2 |
| **CP-04** | RF-04 | Responder escala Likert 1-5 con ítem invertido (`is_reversed: true`). | Si el usuario elige `5`, `answers_coded` guarda `1` y la dimensión recalcula el promedio exacto. | Sprint 3 |
| **CP-05** | RF-05 | Responder P2 visible por regla lógica y luego cambiar P1 para ocultar P2. | Con `clear_value_on_hide: true`, el valor de P2 se elimina del estado y del puntaje final. | Sprint 3 |
| **CP-06** | RF-06 | Publicar instrumento con `variable_code` duplicado vs. válido. | Bloquea publicación si hay duplicados; si es válido crea `instrument_versions` v1 con `codebook_snapshot`. | Sprint 3 |
| **CP-07** | RF-07 | Guardar parcialmente una encuesta, cerrar pestaña y reabrir con `session_token`. | Restaura respuestas previas y acumula `block_latencies_ms` correctamente. | Sprint 4 |
| **CP-08** | RF-08 | Acceder a encuesta con `require_token: true` usando token válido y luego reutilizarlo. | Permite el primer uso (`max_uses = 1`) y rechaza el segundo intento. | Sprint 4 |
| **CP-09** | RF-09 | Completar envío con matriz de 3 filas y ejecutar `ProcessSubmissionJob`. | Se insertan 3 filas individuales en `submission_answers` vinculadas al `submission_id`. | Sprint 4 |
| **CP-10** | RF-10 | Solicitar exportación ZIP de un instrumento con respuestas. | El ZIP contiene `datos_codificados.csv`, `datos_etiquetados.csv` y `codebook.csv` consistentes. | Sprint 5 |
| **CP-11** | RF-11 | Subir archivo ejecutable `.exe` vs. `.pdf` válido y solicitar descarga. | Rechaza `.exe` (`422`), guarda `.pdf` en disco privado y genera URL firmada temporal. | Sprint 4 |
| **CP-12** | RF-12 | Navegar encuesta y abandonar en bloque 3. | `instrument_events` registra `view`, `start` y `block_dropoff` en `blk_03`. | Sprint 5 |
| **CP-13** | RF-13 | Completar envío con webhook activo. | Se envía POST con firma `X-Webhook-Signature` válida y se registra `200` en `webhook_deliveries`. | Sprint 5 |
