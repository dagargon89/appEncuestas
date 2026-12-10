---
id: "02"
titulo: "Arquitectura del Sistema"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 02 — Arquitectura del Sistema

## 1. Vista de Componentes

```mermaid
flowchart TB
    subgraph Cliente [Navegador - React 19 + Inertia.js]
        BO[Backoffice / Dashboard]
        ED[Constructor Tiptap + Inspector Experto]
        PUB[Renderizador Publico Stateless]
    end

    subgraph Backend [Laravel 11+ / PHP 8.2+]
        AUTH[Auth + Workspace Policies]
        PUBSRV[InstrumentPublisherService]
        SUBCTRL[SubmissionController + ScoringEngine]
        QUEUE[Laravel Queues]
        EXP[ExportService ZIP Dual]
    end

    subgraph Persistencia [Servicios Externos / Datos]
        PG[(PostgreSQL 16+ JSONB + Relacional)]
        S3[(Storage Privado S3 / R2)]
        WH[Webhooks Externos / n8n / Futura VPS IA]
    end

    BO -->|Inertia| AUTH
    ED -->|Inertia / JSON| AUTH
    PUB -->|REST Publico| SUBCTRL

    AUTH --> PUBSRV
    AUTH --> EXP
    PUBSRV --> PG
    SUBCTRL --> PG
    SUBCTRL --> S3
    SUBCTRL --> QUEUE
    QUEUE -->|Aplanado Analitico| PG
    QUEUE -->|HMAC-SHA256| WH
```

## 2. Flujo de Envío y Procesamiento (Doble Capa)

```mermaid
sequenceDiagram
    participant U as Encuestado (React)
    participant API as Laravel Backend
    participant DB as PostgreSQL
    participant Q as Queue Worker
    participant WH as Webhook Externo

    U->>API: POST /api/public/submissions/{session}/complete
    API->>API: Recalcular answers_coded y computed_scores
    API->>DB: UPDATE submissions (status=completed, JSONB)
    API->>Q: Dispatch ProcessSubmissionJob
    API-->>U: 200 OK (Confirmacion / Puntaje si aplica)
    Q->>DB: INSERT INTO submission_answers (filas aplanadas)
    Q->>WH: POST payload + X-Webhook-Signature (HMAC)
    Q->>DB: INSERT INTO webhook_deliveries
```

## 3. Estructura de Carpetas Sugerida
- `app/Models/`: Modelos Eloquent con UUID (`HasUuids`) y casts `array`/`AsArrayObject`.
- `app/Policies/`: `WorkspacePolicy`, `InstrumentPolicy`, `SubmissionPolicy`.
- `app/Services/`: `InstrumentPublisherService`, `ScoringEngineService`, `CodebookCompilerService`, `DatasetExportService`.
- `app/Jobs/`: `ProcessSubmissionJob`, `DispatchWebhookJob`.
- `resources/js/Pages/`: Vistas Inertia (`Workspaces/`, `Instruments/Builder.jsx`, `Public/FormRunner.jsx`).
- `resources/js/Components/Editor/`: Nodos personalizados de Tiptap y menú de comandos `/`.
