# VAPRZ Bogotá — Plataforma E-Commerce de Vapeo (Colombia / COP)

Sistema de comercio electrónico modular construido como monolito estructurado por dominios en **Laravel 12 (PHP 8.5)** y frontend **Inertia.js v2 + React 19 + TypeScript + Tailwind CSS v4**, diseñado para comercialización de vaporizadores desechables, sistemas pod, sales de nicotina y accesorios en **Pesos Colombianos (COP)**.

Incluye cumplimiento regulatorio 18+, cuentas de cliente con club de puntos (`loyalty_points`), cupones de descuento, regalos automáticos por monto de compra, tarifas de envío configurables por transportadora/zona y panel administrativo operativo.

---

## Arquitectura y flujo de datos

```mermaid
flowchart LR
    C["Cliente / Navegador (React 19 + Inertia v2)"] -->|"HTTPS / Inertia XHR"| K["Laravel HTTP Kernel"]
    K -->|"Middleware"| M["HandleInertiaRequests / EnsureAdmin"]
    M --> CT["Controllers (Storefront / Checkout / Account / Admin / Webhooks)"]
    CT -->|"FormRequest DTO"| D["Domain Services & Actions (app/Domains/*)"]
    D -->|"DB::transaction + lockForUpdate"| R["Models / CatalogRepository"]
    R --> PG[("PostgreSQL 18")]
    D -->|"HMAC Verification"| PGW["PaymentGatewayInterface (SimulatedColombiaGateway)"]
    D -->|"PHP DTO -> TS"| TS["resources/js/types/generated.d.ts"]
```

- **Capas backend**: `Route -> Controller -> FormRequest -> Action / Service -> Repository / Model -> DTO (spatie/laravel-data)`.
- **Tipado compartido**: `spatie/laravel-typescript-transformer` compila DTOs y Enums PHP hacia `resources/js/types/generated.d.ts`.
- **Integridad transaccional**: la creación de órdenes (`PlaceOrderAction`) bloquea filas de usuario, cupón y variantes (`SELECT ... FOR UPDATE` en orden ascendente de ID), valida stock disponible y utiliza `idempotency_key` único.

---

## Stack tecnológico

| Componente | Tecnología | Versión operativa |
| :--- | :--- | :--- |
| **Lenguaje Backend** | PHP | `8.5.12` (con `pdo_pgsql`, `pgsql`, `mbstring`, `curl`, `zip`, `xml`) |
| **Framework Backend** | Laravel Framework | `^12.0` (`v12.74.0`) |
| **Puente Full-Stack** | Inertia.js Laravel / React | `^2.0` (`v2.0.28` / `@inertiajs/react ^2.0.0`) |
| **DTOs & Codegen TS** | Spatie Laravel Data / TypeScript Transformer | `^4.23` / `^3.3` |
| **Frontend UI** | React + TypeScript + Tailwind CSS + Radix UI | `19.0.0` / `5.7.2` / `4.0.0` |
| **Bundler** | Vite + Laravel Vite Plugin | `^6.0` (`6.1.1`) |
| **Base de Datos** | PostgreSQL | `18` |
| **Calidad & Pruebas** | PHPUnit, Laravel Pint, ESLint, Prettier | `11.5.58` / `1.32.3` / `9.17.0` |

---

## Estructura del repositorio

```text
├── app/
│   ├── Domains/
│   │   ├── Cart/           # Carrito híbrido (sesión/usuario), fusión en login y aplicación de cupones
│   │   ├── Catalog/        # Marcas, categorías, productos, variantes SKU y repositorio SQL
│   │   ├── Identity/       # Libreta de direcciones y verificación de edad 18+
│   │   ├── Inventory/      # Descuento con bloqueo transaccional y libro mayor de movimientos
│   │   ├── Orders/         # Máquina de estados, PlaceOrderAction y métricas de administración
│   │   ├── Payments/       # Contrato PaymentGatewayInterface y verificación HMAC de webhooks
│   │   ├── Promotions/     # Motor de cupones, regalos automáticos por monto y puntos de lealtad
│   │   ├── Shared/         # Enums tipados, excepciones de dominio y formateo COP
│   │   └── Shipping/       # Tarifas por transportadora/zona y cálculo de fletes
│   ├── Http/
│   │   ├── Controllers/    # Controladores delgados por contexto (Storefront, Checkout, Account, Admin, Webhooks)
│   │   ├── Middleware/     # Props compartidas Inertia y control de rol administrador
│   │   └── Requests/       # Validación de entrada en frontera
│   ├── Models/             # Modelo User autenticable y relaciones de dominio
│   └── Providers/          # Bindings DI, prevención de lazy-loading y TypeScript transformer
├── config/                 # Configuración de aplicación, DB, servicios y tienda (config/store.php)
├── database/
│   ├── migrations/         # Esquema PostgreSQL (usuarios, catálogo, promociones, envíos, órdenes, ledgers)
│   └── seeders/            # Semilla inicial con catálogo, tarifas Colombia, cupones y cuentas demo
├── public/images/          # Activos gráficos editoriales de catálogo y collage
├── resources/
│   ├── css/                # Tokens Tailwind v4 y utilidades visuales
│   ├── js/                 # Páginas Inertia, layouts, componentes UI, helpers COP y tipos generados
│   └── views/              # Plantilla raíz Blade (app.blade.php)
├── routes/                 # Definición de rutas web, auth y settings
└── tests/                  # Suites Unit y Feature sobre PostgreSQL
```

---

## Requisitos previos

- **PHP** `>= 8.2` (probado en `8.5.12`) con extensiones `pdo_pgsql`, `pgsql`, `curl`, `dom`, `mbstring`, `openssl`, `xml`, `zip`.
- **Composer** `>= 2.x` (`2.11.1`).
- **Node.js** `>= 20.x` (probado en `24.21.0`) y **npm** (`12.2.1`).
- **PostgreSQL** `>= 16` (`18.x`).

---

## Variables de entorno

Sincronizado con [`.env.example`](.env.example):

| Variable | Tipo | Obligatoria | Descripción | Valor de ejemplo seguro |
| :--- | :--- | :--- | :--- | :--- |
| `APP_NAME` | string | Sí | Nombre visible de la tienda | `"VAPRZ Bogotá"` |
| `APP_ENV` | string | Sí | Entorno de ejecución | `local` |
| `APP_KEY` | string | Sí | Clave de cifrado Laravel (`key:generate`) | `base64:...` |
| `APP_DEBUG` | boolean | Sí | Modo depuración (desactivar en producción) | `true` |
| `APP_TIMEZONE` | string | Sí | Zona horaria del sistema | `America/Bogota` |
| `APP_URL` | url | Sí | URL base de la aplicación | `http://127.0.0.1:8000` |
| `APP_LOCALE` | string | No | Idioma principal | `es` |
| `DB_CONNECTION` | string | Sí | Motor de base de datos | `pgsql` |
| `DB_HOST` | string | Sí | Host de PostgreSQL | `127.0.0.1` |
| `DB_PORT` | integer | Sí | Puerto de PostgreSQL | `5432` |
| `DB_DATABASE` | string | Sí | Nombre de la base de datos | `vappers_tienda` |
| `DB_USERNAME` | string | Sí | Usuario de conexión | `postgres` |
| `DB_PASSWORD` | string | Sí | Contraseña de PostgreSQL | `""` |
| `DB_SSLMODE` | string | No | Modo TLS (`prefer` o `require`) | `prefer` |
| `DB_PGSQL_DISABLE_PREPARES` | boolean | No | Desactiva prepared statements nombrados en `pdo_pgsql` (compatible con PgBouncer `-pooler`) | `true` |
| `SESSION_DRIVER` | string | Sí | Almacenamiento de sesiones | `database` |
| `QUEUE_CONNECTION` | string | Sí | Motor de colas | `database` |
| `CACHE_STORE` | string | Sí | Driver L2 de caché (`file` en local, `database` o `redis` en producción) | `file` |
| `CACHE_PREFIX` | string | No | Prefijo de llaves en caché | `vaprz_` |
| `CACHE_LIMITER` | string | No | Store dedicado para `RateLimiter` (`apc` en contenedor Vercel) | `""` |
| `CACHE_STOREFRONT_L1` | string | No | Caché L1 en memoria compartida por contenedor (`apc` en contenedor Vercel) | `""` |
| `DATA_CACHE_STORE` | string | No | Store de estructuras `spatie/laravel-data` precompiladas (`file` en runtime) | `file` |
| `PAYMENTS_WEBHOOK_SECRET` | string | Sí (prod) | Secreto HMAC-SHA256 obligatorio en producción para `webhooks/pagos` | `""` |
| `PAYMENTS_ALLOW_SANDBOX_CONFIRMATION` | boolean | No | Habilita confirmación manual sandbox fuera de producción | `false` |
| `STORE_BRAND_NAME` | string | Sí | Marca en cabecera/pie de página | `"VAPRZ"` |
| `STORE_BRAND_TAGLINE` | string | No | Subtítulo manuscrito de marca | `"bogota · street vape house"` |
| `STORE_CURRENCY` | string | Sí | Moneda de operación | `COP` |
| `STORE_MIN_AGE` | integer | Sí | Edad mínima legal de compra | `18` |
| `STORE_LOYALTY_COP_PER_POINT` | integer | Sí | Monto en COP requerido para ganar 1 punto | `1000` |
| `STORE_LOYALTY_POINT_VALUE_COP` | integer | Sí | Equivalencia en COP al redimir 1 punto | `50` |
| `VITE_APP_NAME` | string | Sí | Nombre expuesto al bundle Vite | `"${APP_NAME}"` |

---

## Instalación y ejecución

### Desarrollo

```bash
# 1. Instalar dependencias PHP y JS
composer install
npm install

# 2. Configurar entorno
cp .env.example .env
php artisan key:generate
# Ajustar credenciales PostgreSQL en .env

# 3. Migrar base de datos y sembrar catálogo Colombia
php artisan migrate --seed

# 4. Generar tipos TypeScript desde DTOs PHP
php artisan typescript:transform

# 5. Levantar backend y Vite en desarrollo
composer run dev
```

### Construcción para producción y SSR

```bash
composer install --no-dev --optimize-autoloader
npm ci
npm run build:ssr
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan migrate --force
```

Para servir renderizado en servidor (SSR) en producción, ejecutar simultáneamente el proceso de PHP/Octane, worker de colas (`php artisan queue:work`) y servidor SSR (`php artisan inertia:start-ssr`).

---

## Uso, contratos y endpoints principales

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/up` | Público | Healthcheck HTTP nativo de Laravel |
| `GET` | `/healthz` | Público | Healthcheck de dependencias (PostgreSQL + caché) sin sesión |
| `GET` | `/` | Público | Portada editorial con drops destacados, categorías y beneficios |
| `GET` | `/catalogo` | Público | Catálogo filtrable (`search`, `category`, `brand`, `nicotine`, `sort`) |
| `GET` | `/productos/{slug}` | Público | Detalle de producto, ficha técnica y selector de sabor/nicotina |
| `POST` | `/verificacion-edad` | Público | Persiste cookie de confirmación 18+ (`vaprz_age_18`) |
| `POST` | `/carrito/agregar` | Público | Agrega variante (`variant_id`, `quantity`) validando stock disponible |
| `PATCH` | `/carrito/items/{cartItem}` | Público | Actualiza cantidad en carrito |
| `DELETE` | `/carrito/items/{cartItem}` | Público | Elimina ítem del carrito |
| `POST` | `/carrito/cupon` | Público/Cuenta | Valida y aplica cupón al carrito activo |
| `GET` | `/dashboard` | Autenticado | Cuenta Club VAPRZ: puntos, cupones, regalos, pedidos y direcciones |
| `GET` | `/checkout` | Autenticado | Resumen de compra, cotización de transportadoras y redención de puntos |
| `POST` | `/checkout` | Autenticado | Ejecuta `PlaceOrderAction` atómico e idempotente (`idempotency_key`) |
| `GET` | `/checkout/ordenes/{order}` | Autenticado | Recibo de orden y simulación de pago sandbox |
| `GET` | `/admin` | Admin | Panel operativo: órdenes, tarifas de envío, cupones, regalos e inventario |
| `POST` | `/webhooks/pagos` | Firma HMAC | Receptor stateless validado con cabecera `X-Payment-Signature` (`HMAC-SHA256`) |

---

## Scripts disponibles y suite de pruebas

| Comando | Propósito |
| :--- | :--- |
| `composer run dev` | Ejecuta `artisan serve`, `queue:listen`, `pail` y `vite` en paralelo |
| `npm run build` | Compila assets de cliente en `public/build/` |
| `npm run build:ssr` | Compila bundle cliente + servidor SSR en `bootstrap/ssr/ssr.js` |
| `npm run lint` | Ejecuta ESLint con reglas de React, Hooks y TypeScript |
| `npm run format:check` | Verifica formato Prettier en `resources/` |
| `npx tsc --noEmit` | Validación estricta de tipos TypeScript |
| `./vendor/bin/pint --test` | Verifica estilo PSR-12 / Laravel Pint en PHP |
| `php artisan typescript:transform` | Regenera `resources/js/types/generated.d.ts` desde `app/Domains/` |
| `php artisan test` | Ejecuta la suite completa PHPUnit (`Unit` y `Feature`) contra `neondb_test` |

---

## Despliegue y contenedores

El repositorio incluye [`vercel.json`](vercel.json), [`Dockerfile.vercel`](Dockerfile.vercel), `.vercelignore` y [`.dockerignore`](.dockerignore) con arquitectura explícita de despliegue para **Vercel Functions (Container Image)** (`php-fpm 8.4` con `opcache + jit + apcu + pdo_pgsql`, `nginx` y assets Vite precompilados) en `iad1`, junto a **Neon PostgreSQL (`aws-us-east-1`)**:
1. **Separación Build vs Runtime**: Durante el build OCI se optimiza Composer, se compilan assets Vite y se pregeneran `route:cache`, `view:cache` y `data:cache-structures`. Al arrancar el contenedor únicamente se genera `/tmp/laravel-cache/config.php` (`config:cache`) con las variables de entorno en vivo.
2. **Caché multinivel y latencia**: `StorefrontCache` usa `L0` (memoria por petición) → `L1` (`apcu` compartido en los workers FPM del contenedor) → `L2` (`database` en Neon para sincronizar el entero `storefront:catalog_epoch`), y `RateLimiter` se ejecuta sobre `apc` (`CACHE_LIMITER=apc`). Configurar `SESSION_DRIVER=cookie` (cifrada con `APP_KEY`) en Vercel elimina lecturas/escrituras de `sessions` en Postgres por cada navegación.
3. **Migraciones y variables**: Ejecutar `php artisan migrate --force` contra el endpoint directo de Neon (no `-pooler`) antes de promover tráfico, y mantener `APP_ENV=production`, `APP_DEBUG=false`, `DB_CONNECTION=pgsql`, `DB_PGSQL_DISABLE_PREPARES=true`, `DB_SSLMODE=require`, `LOG_CHANNEL=stderr`, `PAYMENTS_WEBHOOK_SECRET` y `PAYMENTS_ALLOW_SANDBOX_CONFIRMATION=false`.
4. **Despliegues VPS/Docker tradicionales**: Ejecutar un worker dedicado (`php artisan queue:work --tries=3`) y opcionalmente SSR Node (`php artisan inertia:start-ssr`).

---

## Licencia y autoría

Este proyecto se distribuye bajo licencia MIT ([`LICENSE`](LICENSE)).

Copyright (c) 2026 **anthra123x**.

