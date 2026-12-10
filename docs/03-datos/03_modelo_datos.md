---
id: "03"
titulo: "Modelo de Datos y Esquema JSON"
proyecto: "Plataforma Adaptativa de Encuestas e Instrumentos de Investigacion"
version: "1.0.0"
estado: "aprobado"
fecha: "2026-12-09"
responsable: "David García"
aprobado_por: "David García"
---

# 03 — Modelo de Datos y Esquema JSON

## 1. Diagrama Entidad-Relación

```mermaid
erDiagram
    WORKSPACES ||--o{ WORKSPACE_USER : tiene
    USERS ||--o{ WORKSPACE_USER : pertenece
    WORKSPACES ||--o{ INSTRUMENTS : contiene
    INSTRUMENTS ||--o{ INSTRUMENT_VERSIONS : publica
    INSTRUMENTS ||--o{ RESPONDENT_TOKENS : genera
    INSTRUMENTS ||--o{ SUBMISSIONS : recibe
    INSTRUMENT_VERSIONS ||--o{ SUBMISSIONS : versiona
    RESPONDENT_TOKENS ||--o{ SUBMISSIONS : identifica
    SUBMISSIONS ||--o{ SUBMISSION_ANSWERS : aplana
    SUBMISSIONS ||--o{ SUBMISSION_FILES : adjunta
    INSTRUMENTS ||--o{ INSTRUMENT_EVENTS : registra
    INSTRUMENTS ||--o{ WEBHOOK_ENDPOINTS : configura
    WEBHOOK_ENDPOINTS ||--o{ WEBHOOK_DELIVERIES : audita
```

## 2. DDL PostgreSQL 16+

```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(160) UNIQUE NOT NULL,
    default_theme JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE workspace_user (
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'editor',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE instruments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(260) UNIQUE NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'draft',
    draft_schema JSONB NOT NULL DEFAULT '{"schema_version":"1.0","meta":{},"dimensions":[],"variables":[],"blocks":[],"logic":[]}'::jsonb,
    theme_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    settings JSONB NOT NULL DEFAULT '{"allow_partial_save":true,"clear_value_on_hide":true,"require_token":false}'::jsonb,
    active_version_id UUID NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE instrument_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instrument_id UUID NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    schema_snapshot JSONB NOT NULL,
    codebook_snapshot JSONB NOT NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (instrument_id, version_number)
);

CREATE TABLE respondent_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instrument_id UUID NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
    token_code VARCHAR(64) UNIQUE NOT NULL,
    subject_hash VARCHAR(128) NULL,
    wave VARCHAR(50) NULL,
    prefill_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    max_uses INT NOT NULL DEFAULT 1,
    uses_count INT NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instrument_id UUID NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
    instrument_version_id UUID NOT NULL REFERENCES instrument_versions(id) ON DELETE RESTRICT,
    token_id UUID NULL REFERENCES respondent_tokens(id) ON DELETE SET NULL,
    session_token VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'in_progress',
    answers_raw JSONB NOT NULL DEFAULT '{}'::jsonb,
    answers_coded JSONB NOT NULL DEFAULT '{}'::jsonb,
    computed_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
    telemetry JSONB NOT NULL DEFAULT '{"total_duration_ms":0,"block_latencies_ms":{},"quality_flags":[]}'::jsonb,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ NULL
);

CREATE TABLE submission_answers (
    id BIGSERIAL PRIMARY KEY,
    instrument_id UUID NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
    submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    variable_code VARCHAR(100) NOT NULL,
    dimension_code VARCHAR(100) NULL,
    numeric_value DOUBLE PRECISION NULL,
    text_value TEXT NULL,
    latency_ms INT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE submission_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    block_id VARCHAR(64) NOT NULL,
    variable_code VARCHAR(100) NOT NULL,
    disk VARCHAR(40) NOT NULL DEFAULT 's3',
    path VARCHAR(500) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE instrument_events (
    id BIGSERIAL PRIMARY KEY,
    instrument_id UUID NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
    instrument_version_id UUID NOT NULL REFERENCES instrument_versions(id) ON DELETE CASCADE,
    session_token VARCHAR(100) NOT NULL,
    event_type VARCHAR(30) NOT NULL,
    block_id VARCHAR(64) NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE webhook_endpoints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instrument_id UUID NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
    url VARCHAR(500) NOT NULL,
    secret_key VARCHAR(128) NOT NULL,
    events JSONB NOT NULL DEFAULT '["submission.completed"]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE webhook_deliveries (
    id BIGSERIAL PRIMARY KEY,
    webhook_endpoint_id UUID NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
    submission_id UUID NULL REFERENCES submissions(id) ON DELETE SET NULL,
    event_type VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL,
    response_status INT NULL,
    response_body TEXT NULL,
    attempts INT NOT NULL DEFAULT 0,
    delivered_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_submissions_instrument_status ON submissions (instrument_id, status);
CREATE INDEX idx_submissions_answers_coded ON submissions USING GIN (answers_coded);
CREATE INDEX idx_submission_answers_analytics ON submission_answers (instrument_id, variable_code, numeric_value);
CREATE INDEX idx_instrument_events_funnel ON instrument_events (instrument_id, event_type, created_at);
```

## 3. Reglas del Esquema JSON (`schema_snapshot` v1.0)
- **Secciones:** `meta`, `dimensions`, `variables`, `blocks`, `logic`.
- **Contenedores:** `page_break` y `group` (con `randomize_children` y arreglo `children`).
- **Matrices (`question_matrix`):** `columns` compartidas con `numeric_value` y `rows` con `variable_code`, `dimension_code` e `is_reversed`.
- **Inversión automática:** Para ítems con `is_reversed: true`, el puntaje codificado se calcula como `(max_col + min_col) - valor_elegido`.
- **Limpieza condicional:** `clear_value_on_hide: true` por defecto.
