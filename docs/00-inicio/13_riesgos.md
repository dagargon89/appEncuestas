---
id: "13"
titulo: "Matriz de Riesgos"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 13 — Matriz de Riesgos

Escala de Probabilidad (1-5) x Impacto (1-5) = Severidad (1-25). Todo riesgo con severidad >= 6 cuenta con dueño y plan de mitigación.

| ID | Riesgo | Prob. | Imp. | Sev. | Dueño | Mitigación |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **RSK-01** | Latencia o desconexión entre hosting PHP en producción y PostgreSQL externo administrado. | 3 | 4 | **12** | David García | Seleccionar región de PostgreSQL cercana al servidor web, habilitar connection pooling (PgBouncer/Neon) y optimizar consultas con índices GIN. |
| **RSK-02** | Contaminación de puntajes por respuestas ocultas tras cambios en lógica condicional. | 4 | 4 | **16** | David García | Activar `clear_value_on_hide: true` por defecto y recalcular `answers_coded` y `computed_scores` tanto en cliente como en backend al guardar. |
| **RSK-03** | Corrupción de datos históricos al editar un instrumento que ya tiene respuestas. | 3 | 5 | **15** | David García | Implementar `instrument_versions` inmutables; cada `submission` se vincula permanentemente a la versión exacta contestada. |
| **RSK-04** | Complejidad excesiva en el editor Tiptap al sincronizar nodos personalizados y matrices. | 3 | 3 | **9** | David García | Encapsular cada tipo de pregunta como NodeView independiente de React y validar el esquema JSON antes de guardar/publicar. |
| **RSK-05** | Exposición no autorizada de archivos adjuntos subidos por encuestados. | 2 | 5 | **10** | David García | Almacenar archivos en disco privado (S3/R2) y servirlos exclusivamente mediante URLs firmadas temporales tras validar RBAC. |
| **RSK-06** | Sobrecarga en consultas analíticas sobre `JSONB` con alto volumen de respuestas. | 2 | 3 | **6** | David García | Desnormalizar respuestas de forma asíncrona en `submission_answers` mediante Laravel Queues con índices compuestos. |
