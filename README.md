# AppEncuestas — Plataforma Adaptativa de Encuestas e Instrumentos de Investigación

Plataforma web **Document-First** (estilo Tally.so) construida con **Laravel 12 + Inertia.js v2 + React 19 (TypeScript) + PostgreSQL 16**, diseñada para investigación psicométrica y análisis estadístico.

## Requisitos Locales
- **Docker** (solo para PostgreSQL 16)
- **PHP 8.2+** con extensiones `pdo_pgsql`, `mbstring`, `xml`, `fileinfo`, `zip`
- **Composer 2+**
- **Node.js 20+** y `npm`

## Arranque Rápido en Local

```bash
# 1. Levantar PostgreSQL 16 en Docker
docker compose up -d

# 2. Instalar dependencias
composer install
npm install

# 3. Configurar entorno, migraciones y datos de demostración
cp .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed

# 4. Compilar assets e iniciar entorno de desarrollo
npm run build
composer run dev
```

### Credenciales de demostración (`BurnoutDemoSeeder`)
Contraseña para todos: `password`
- **Owner:** `owner@appencuestas.test`
- **Editor:** `editor@appencuestas.test`
- **Analyst:** `analyst@appencuestas.test`
- **Auditor:** `auditor@appencuestas.test`
- **Encuesta pública demo:** `/f/escala-burnout-demo`

## Verificación y Pruebas

```bash
./vendor/bin/pint --test
./vendor/bin/phpstan analyse --no-progress --memory-limit=512M
./vendor/bin/pest
npm run test
npm run lint
npm run build
```

## Despliegue a Producción

1. **PostgreSQL 16 administrado (Neon / Supabase / RDS):**
   - Configurar `DB_CONNECTION=pgsql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` y `DB_SSLMODE=require`.
   - Ejecutar `php artisan migrate --force`.
2. **Almacenamiento privado (S3 / Cloudflare R2):**
   - Configurar `FILESYSTEM_DISK=s3` y credenciales `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET`, `AWS_ENDPOINT`.
   - Nunca exponer el bucket públicamente; las descargas se generan mediante URLs firmadas temporales de 10 minutos (`PrivateFileService`).
3. **Worker de Colas (Procesamiento analítico + Webhooks HMAC):**
   - Mantener activo un proceso supervisado (Supervisor / systemd):
     ```bash
     php artisan queue:work --tries=3 --backoff=10,60,300 --sleep=3 --max-time=3600
     ```
4. **Verificación de Webhooks salientes (`X-Webhook-Signature`):**
   - Cada entrega incluye `X-Webhook-Signature: sha256=<hex>`, calculada con `HMAC-SHA256` sobre el cuerpo JSON crudo usando el secreto mostrado al crear el webhook.
