---
id: "08"
titulo: "Experiencia de Usuario (UX)"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 08 — Experiencia de Usuario (UX)

## 1. Principios de Interfaz
- **Escritura sin fricción (Document-First):** El creador redacta el instrumento como un documento limpio en Tiptap; los metadatos estadísticos (`variable_code`, `dimension_code`, `is_reversed`) viven en un panel lateral colapsable ("Inspector Experto") para no saturar a usuarios básicos.
- **Renderizado Adaptativo:** El encuestado visualiza una interfaz limpia, responsiva y accesible, con barra de progreso opcional y estilos inyectados por Design Tokens (CSS Variables).

## 2. Flujos Principales
1. **Creación de Instrumento:** Workspace -> Nuevo Instrumento -> Escritura con `/` -> Configuración de dimensiones y reglas -> Vista previa -> Publicar versión.
2. **Respuesta Pública:** Acceso por slug (o enlace con `?t=token`) -> Validación silenciosa -> Guardado parcial automático por cambio de bloque -> Pantalla de cierre personalizada.
3. **Análisis y Auditoría:** Backoffice -> Selección de instrumento -> Revisión de embudo de abandono y banderas de calidad -> Descarga de ZIP dual.
