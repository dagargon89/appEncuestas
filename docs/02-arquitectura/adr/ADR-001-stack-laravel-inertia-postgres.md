---
id: "ADR-001"
titulo: "Selección de Stack: Laravel + Inertia.js + React + PostgreSQL"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# ADR-001 — Selección de Stack: Laravel + Inertia.js + React + PostgreSQL

**Estado:** aceptado

## Contexto
La plataforma requiere un constructor visual altamente interactivo estilo Tally.so (editor de bloques basado en Tiptap/ProseMirror), un renderizador público reactivo, un panel administrativo con RBAC y exportación estadística, y una base de datos capaz de combinar integridad relacional con consultas rápidas sobre esquemas dinámicos en JSON y futura expansión a `pgvector`.

## Opciones Evaluadas

### Opción A: Laravel + FilamentPHP (Livewire) + React aislado + MySQL
- **Pros:** Backoffice rápido con Filament; compatibilidad directa con MySQL de hosting compartido.
- **Contras:** Fricción técnica y riesgo de conflictos de hidratación DOM al convivir Livewire con un editor React/Tiptap complejo; pérdida de `JSONB`, índices `GIN` y ruta directa a `pgvector`.

### Opción B: Laravel + Inertia.js + React + PostgreSQL (Elegida)
- **Pros:** Stack unificado en el frontend (un solo sistema de diseño con Tailwind y React para backoffice, constructor y encuestas públicas); soporte nativo de `JSONB`, índices `GIN` y `UUID` en PostgreSQL; compatibilidad futura con `pgvector` en Fase 3; despliegue viable conectando Laravel a un PostgreSQL administrado externo (Neon/Supabase) o VPS.
- **Contras:** Requiere construir las tablas y formularios del backoffice en React en lugar de generarlos automáticamente con Filament.

### Opción C: FastAPI (Python) + React SPA + PostgreSQL
- **Pros:** Ecosistema nativo para ciencia de datos e IA desde el día uno.
- **Contras:** Mayor tiempo de desarrollo inicial para autenticación, RBAC, colas, almacenamiento firmado y CRUD administrativo comparado con Laravel; requiere VPS desde el primer despliegue.

## Decisión
Se adopta la **Opción B: Laravel + Inertia.js + React (Vite + Tailwind + Tiptap) + PostgreSQL**. El desarrollo se realizará con PostgreSQL en local y en producción se conectará a un servicio externo administrado de PostgreSQL (o VPS propia).

## Consecuencias
- **Positivas:** Cero conflictos entre Livewire y React; reutilización total de componentes UI y lógica de validación; base de datos preparada para análisis avanzado e IA futura.
- **Negativas:** Se asume la creación de componentes de backoffice en React (mitigable usando librerías headless o shadcn/ui) y la gestión de una conexión externa a PostgreSQL en producción.
