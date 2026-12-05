# Análisis de rendimiento, entrega y base de datos — VAPRZ (v3)

**Fecha de análisis:** 2026-12-04 03:47–04:47 UTC (carga, logs y métricas) y 2026-12-05 15:00–15:15 UTC (verificación puntual)
**Commit analizado:** `bf2e4da` (`perf(edge): raise Vercel purge HTTP timeout to accommodate TLS handshake`)
**Producción:** `https://vape-house-ten.vercel.app`
**Deployment activo:** `dpl_HSpkR3dFGKeFXUYL8PdmDPG1SmPD` (READY, `LAMBDAS`/`container`, región `iad1`, creado 2026-12-04 04:20:45 UTC)
**Base de datos:** Neon `silent-mode-80596166` / `br-broad-frost-bbfxdktt` / `neondb`, `aws-us-east-1`, PostgreSQL 18.7, compute `0.25–0.25 CU`
**Plan Vercel:** Hobby (retención de runtime logs: 1 hora; sin Observability Plus)

Este documento es de solo análisis. No se modificó código de la aplicación. Se ejecutó una prueba de carga controlada (solo `GET`, sin cookies de sesión, sin escrituras) contra producción y se contrastó con la API de Vercel y con consultas de solo lectura a Neon.

---

## 0. Cambios respecto a la v2

La v2 se hizo sobre `0f89b12`. Entre esa versión y `bf2e4da` se desplegaron `ca18774`, `af7ffae`, `d4d4215`, `05988e0` y `bf2e4da`. La mayoría de los hallazgos P0/P1 de la v2 están resueltos o atenuados; los que siguen abiertos se reclasifican en las secciones 3–5.

### 0.1 Fixes verificados

| Hallazgo v2 | Estado en v3 | Evidencia |
|---|---|---|
| P0-1: workers FPM bloqueados y muertos a los 30 s | **Resuelto** | `fastcgi_keep_conn off`, `request_terminate_timeout=15s`, `fastcgi_read_timeout=16s`; 0 eventos `execution timed out` tras 595 + 220 peticiones |
| P0-2: TTL de borde de 60 s y variantes de URL | **Resuelto** | `s-maxage` 300 s (legal 3600 s), SWR 900/86400 s, tags y purge por tag; UTM responde 301 canónico cacheado |
| P0-3: rate limit 180/min en APCu por instancia | **Atenuado** | Redis como limitador, 300/min lectura y 60/min búsqueda; sigue siendo ventana fija por sujeto/IP |
| P0-4: observabilidad insuficiente | **Parcial** | `pm.status_path`, `ping.path` y `slowlog=5s` activos; Sentry sigue sin DSN y Hobby retiene 1 h |
| P0-5: cold start | **Confirmado en configuración** | Neon `suspend_timeout_seconds=0` y `0.25 CU` fijas; el compute se reinició a las 15:09:29 al consultarlo tras inactividad |
| P1-1: `CACHE_STORE=database` + lock por clave fría | **Resuelto** | `CACHE_STORE=redis`, `CACHE_LIMITER=redis`, `CACHE_LOCK_STORE=redis`, `CACHE_STOREFRONT_L1=apc`; tabla `cache_locks` con 0 filas |
| P1-2: `data-page` de 36,7 KB y Ziggy de 10,4 KB | **Mejorado** | `data-page` 21.563 B escapado / 13.239 B JSON; Ziggy 1.540 B (19 rutas) |
| P1-3: dashboard admin sin caché | **Resuelto** | `admin:overview:v1` con TTL 30 s (`AdminDashboardService.php:29`) |
| P1-4: sobre-indexación | **Sigue** | 50 de 79 índices con `idx_scan=0`; sin impacto actual por el tamaño de las tablas |
| P1-5: cola muerta y drenado por HTTP | **Parcial** | `QUEUE_CONNECTION=sync`; `QueueDrainController` sigue existiendo, pero no hay jobs encolados |
| P1-6: `healthz` escribía en la base | **Resuelto** | `SELECT 1` y sonda de caché sin escritura (`HealthController.php:22-37`); respuesta 110 B |
| P1-7: tabla `sessions` residual | **Sigue** | `SESSION_DRIVER=cookie`, tabla con 1 fila y 570 seq scans acumulados |
| P2-1: `favicon.ico` vacío | **Resuelto** | 7.101 B y `200` |
| P2-2: `sitemap.xml` inexistente | **Resuelto** | `200`, 2.972 B, `s-maxage=600`, tag `storefront:sitemap` |
| P2-3: 404 con HTML completo | **Resuelto** | 404 compacto de 841 B, cacheado en el borde cuando es anónimo |
| P2-7: sin Larastan | **Resuelto** | Larastan nivel 5 en CI (`05988e0`) |
| P2-9: logs Hobby de 1 h | **Sigue** | Limitación del plan; no hay exportación a un colector externo |

### 0.2 Hallazgos nuevos de esta versión

1. **Neon se suspende de inmediato (`suspend_timeout_seconds=0`) y no autoescala (`0.25–0.25 CU`).** Es la causa estructural del cold start de base de datos; la latencia exacta de reanudación no se aisló en esta prueba. **[VERIFICADO]** (configuración) / **[HIPÓTESIS]** (atribución de latencia)
2. **La prueba de saturación confirma que el origen aguanta sin 5xx, pero con latencia de ~1 s a 12 hilos sostenidos.** El techo ya no son los timeouts de FPM, sino la capacidad del contenedor y de Neon. **[VERIFICADO]**
3. **El peso visual del home está en las imágenes, no en el HTML.** 15 preloads de imagen (11 únicas, ~731 KiB), 13 `<img>` y 0 `loading="lazy"`. **[VERIFICADO]**
4. **`statement_timeout=0` y `lock_timeout=0` en PostgreSQL.** Una consulta patológica o un lock retenido puede ocupar una conexión sin límite. **[VERIFICADO]**
5. **Sentry está instalado pero no configurado.** `/healthz` devuelve `"sentry":"unconfigured"` y no hay `SENTRY_DSN` en las variables de producción. **[VERIFICADO]**
6. **El HTML cacheado reutiliza el nonce CSP entre visitantes.** Es una consecuencia esperada del cacheo de página completa, pero debilita el propósito del nonce. **[VERIFICADO]**

---

## 1. Resumen ejecutivo

La capa de entrega quedó en buen estado. En la prueba principal de **595 peticiones en 33,8 s (≈1.055 req/min)**, todas las respuestas fueron `200`, sin 429 y sin 5xx. El borde absorbió 412 peticiones (`HIT`) y 183 llegaron al origen (`MISS`), incluyendo la fase que fuerza `MISS` por diseño. El caso `HIT` se mantiene estable: TTFB p50 152 ms, p90 335 ms. El caso `MISS` mejoró de forma clara frente a la v2: p50 446 ms, p90 714 ms y p99 1.070 ms (antes p99 2.203 ms).

Los tres problemas que quedan, en orden de impacto:

1. **Neon es el eslabón más frágil del camino `MISS`. [VERIFICADO]** El endpoint tiene `autoscaling_limit_min_cu=0.25`, `autoscaling_limit_max_cu=0.25` y `suspend_timeout_seconds=0`. El compute se reinició a las 15:09:29 UTC al ejecutar la primera consulta tras inactividad; es decir, no hay margen para absorber un pico ni para evitar el coste de reanudación. La base es pequeña (10 MB en `neondb`) y las consultas de aplicación son rápidas, pero el arranque en frío se paga en cada periodo de calma (la latencia exacta de reanudación no se aisló).
2. **El origen se satura alrededor de 1 s por petición bajo carga sostenida. [VERIFICADO]** Con 12 hilos y cache-bust, la latencia p50 fue 0,971 s, p90 1,147 s y máx 2,062 s, sin 5xx. No es una caída, pero sí una curva de saturación: el contenedor comparte CPU entre Nginx, PHP-F1.446,5 créditos
PM y el sidecar de SSR, y el pool es de 10 workers.
3. **La observabilidad sigue siendo parcial. [VERIFICADO]** Ya existen `pm.status_path`, `ping.path` y `slowlog`, y el access log tiene tiempos (`rt`, `urt`, `ucs`). Pero Sentry no tiene DSN, no hay percentiles agregados y Hobby solo conserva 1 hora de logs. Diagnosticar una regresión de latencia sigue dependiendo de pruebas manuales.

La base de datos **no es un cuello de botella de consultas**: 96,89 % de buffer hit, 0 deadlocks, 0 archivos temporales y consultas de aplicación por debajo de 2 ms en la ventana medida. El problema es de **capacidad y ciclo de vida del compute**, no de índices ni de planes de consulta.

### Números clave (v3)

| Métrica | Valor medido |
|---|---|
| Peticiones de la prueba | 595 en 33,8 s (≈1.055 req/min) |
| Respuestas | 595 × 200; 0 × 429; 0 × 5xx |
| Distribución de caché | 412 `HIT` / 183 `MISS` |
| TTFB `warm` | p50 129 ms, p90 225 ms, p99 765 ms |
| TTFB `HIT` | p50 **152 ms**, p90 335 ms, p99 750 ms, máx 4.825 ms (un outlier en `/terminos`) |
| TTFB `MISS` forzado | p50 **446 ms**, p90 714 ms, p99 **1.070 ms**, máx 1.118 ms |
| Tiempo total `HIT` (TTFB + cuerpo) | p50 634 ms, p90 1.741 ms |
| Saturación de origen (12 hilos, cache-bust) | p50 0,971 s, p90 1,147 s, máx 2,062 s; 0 × 5xx |
| Workers FPM terminados | **0** en la ventana analizada |
| HTML del home | 99.298 B crudo / 20.529 B gzip / **17.230 B brotli** |
| `data-page` | 21.563 B escapado / 13.239 B JSON |
| Imágenes precargadas | 15 preloads, 11 únicas, **~731 KiB** |
| Neon | `neondb` 10 MB, hit 96,89 %, 0 deadlocks, `suspend_timeout_seconds=0` |

---

## 2. Evidencia recolectada

### 2.1 Entorno verificado

| Componente | Valor | Fuente |
|---|---|---|
| Framework | `laravel/framework ^12`, `inertiajs/inertia-laravel ^2` | `composer.json` |
| Runtime | Contenedor Docker: Nginx + PHP-FPM + Node SSR en el mismo contenedor | `Dockerfile.vercel`, `docker/entrypoint.sh` |
| Región | `iad1` única | `vercel.json` |
| Tipo de deployment | `LAMBDAS`, framework `container` | API Vercel |
| PHP-FPM | `pm=dynamic`, `max_children=10`, `start_servers=3`, `min_spare=2`, `max_spare=5`, `max_requests=400`, `request_terminate_timeout=15s`, `slowlog=5s`, `status_path=/fpm-status` | `docker/zz-vercel.conf:7-18` |
| PHP | `memory_limit=128M`, OPcache/JIT, APCu 64M | `docker/php.ini` |
| Nginx | `fastcgi_keep_conn off`, `connect_timeout 2s`, `send_timeout 15s`, `read_timeout 16s` | `docker/nginx.conf.template:157,165-167` |
| Caché | `CACHE_STORE=redis`, `CACHE_LIMITER=redis`, `CACHE_LOCK_STORE=redis`, `CACHE_STOREFRONT_L1=apc`, `DATA_CACHE_STORE=file` | env de producción y `docker/entrypoint.sh:20-31` |
| Sesión | `SESSION_DRIVER=cookie` | env de producción |
| Cola | `QUEUE_CONNECTION=sync`, sin worker ni cron | env de producción, `config/queue.php:16` |
| SSR | `INERTIA_SSR_ENABLED` con valor por defecto `true`; bundle de 2,4 MB presente | `docker/entrypoint.sh:33,47`, `bootstrap/ssr/ssr.js` |
| BD | Neon free_v3, `0.25–0.25 CU`, `us-east-1`, PostgreSQL 18.7, pooler desactivado | API Neon |
| Extensiones | `pg_trgm`, `pg_stat_statements` | consulta a Neon |

Nota: el proceso SSR no es verificable desde fuera del contenedor. La configuración lo activa por defecto y el bundle existe; se asume activo, pero no se midió su CPU de forma aislada. **[HIPÓTESIS]**

### 2.2 Prueba de carga

Metodología: cliente en Bogotá, HTTP/2 con keep-alive por hilo, solo `GET`, sin cookies de sesión ni cabeceras de autenticación. Tres fases sobre el mismo conjunto de URLs:

- `warm`: 6 hilos × 8 s, URLs sin cache-bust.
- `hit`: 16 hilos × 12 s, URLs sin cache-bust (tráfico tipo visitante).
- `origin`: 8 hilos × 12 s, `?nc=<aleatorio>` para forzar `MISS` y medir el contenedor.

| Fase | n | Códigos | Caché | TTFB p50 | p90 | p99 | Máx |
|---|---:|---|---|---:|---:|---:|---:|
| `warm` | 179 | 200 × 179 | 166 `HIT` / 13 `MISS` | 129 ms | 225 ms | 765 ms | 981 ms |
| `hit` | 246 | 200 × 246 | 246 `HIT` | **152 ms** | 335 ms | 750 ms | 4.825 ms |
| `origin` | 170 | 200 × 170 | 170 `MISS` | **446 ms** | 714 ms | **1.070 ms** | 1.118 ms |

El máximo de 4.825 ms en `hit` corresponde a un único `/terminos`; el p99 de esa URL fue 2.609 ms y el resto de URLs tuvo p99 ≤ 751 ms. Se trata de un outlier aislado, no de una cola sistemática.

Prueba adicional de saturación (`/tmp/opencode/stress.py`): 12 hilos durante 18 s con cache-bust, 220 respuestas, **0 × 5xx y 0 timeouts**, p50 0,971 s, p90 1,147 s, máx 2,062 s. La curva es consistente con un origen de 10 workers compartiendo CPU con Nginx y SSR.

Lectura: el caso `HIT` es sano. El caso `MISS` ya no tiene la cola de 2 s de la v2, pero sigue costando ~0,45 s de mediana y ~1,07 s en p99 desde Bogotá. El tiempo total `HIT` (p50 634 ms) recuerda que el cuerpo del HTML y los recursos también pesan: el TTFB no es toda la experiencia.

Por URL (TTFB p50 / p90):

| URL | `hit` | `origin` |
|---|---|---|
| `/` | 152 / 264 ms | 506 / 805 ms |
| `/catalogo` | 154 / 359 ms | 447 / 627 ms |
| `/productos/elf-bar-bc10000-black-edition` | 156 / 316 ms | 436 / 607 ms |
| `/productos/lost-mary-mt15000-turbo` | 159 / 358 ms | 418 / 689 ms |
| `/terminos` | 143 / 266 ms | 436 / 802 ms |

### 2.3 Borde, TTL y tags

Encabezados actuales de un `GET` anónimo:

```
HTTP/2 200
cache-control: max-age=0, public
x-vercel-cache: HIT | STALE | MISS
age: 425
vary: Accept-Encoding
vary: X-Inertia, Accept-Encoding
x-ratelimit-limit: 300
x-ratelimit-remaining: 299
```

El middleware aplica `public, max-age=0, s-maxage=300, stale-while-revalidate=900` para storefront y `s-maxage=3600, stale-while-revalidate=86400` para legales (`OptionalStorefrontSessionMiddleware.php:174-185`). Vercel normaliza el encabezado externo a `max-age=0, public` y conserva el TTL de CDN; el navegador revalida, el borde cachea. **[VERIFICADO]**

Puntos comprobados:

- **Sin `Set-Cookie`** en GET anónimos; `vary` no incluye `Cookie` por diseño (`ensureVaryWithoutCookie`, `:219-235`).
- **Tags por dominio:** `storefront`, `storefront:home`, `storefront:catalog`, `storefront:product`, `storefront:product:<slug>`, `storefront:legal`, `storefront:sitemap` (`:198-216`, `SitemapController.php:59`).
- **Purge por tag verificado:** `invalidate_by_tags(["storefront:product"])` dejó el producto en `STALE` y la siguiente petición volvió a `HIT` con `age` reiniciado.
- **Tracking canónico:** `/?utm_source=test` responde `301` a la URL limpia con `s-maxage=86400, stale-while-revalidate=604800` (`:165-166`). Evita que UTM genere `MISS` permanentes.
- **Variantes de compresión:** gzip y brotli son entradas de caché separadas. La primera petición con `br` puede ser `MISS` aunque la misma URL con `gzip` esté en `HIT`; después ambas convergen. Es comportamiento normal de Vercel, no un fallo.
- **Assets:** `/build/assets/*` con `public, max-age=31536000, immutable`; `/images/*` con `public, max-age=604800`; `/robots.txt` con `public, max-age=3600`; `/sitemap.xml` con `s-maxage=600`.
- **404:** HTML compacto de 841 B, `cache-control: max-age=0, public` cuando es anónimo (`bootstrap/app.php:63-85`).
- **`/healthz`:** `200`, 110 B, `cache-control: no-cache, private`; no se cachea.

### 2.4 Origen y PHP-FPM

Los cambios de `ca18774` resolvieron el síntoma de la v2:

- `fastcgi_keep_conn off` elimina las conexiones FastCGI mantenidas que inmovilizaban workers (`docker/nginx.conf.template:157`).
- `request_terminate_timeout=15s` libera workers antes (`docker/zz-vercel.conf:16`).
- `fastcgi_connect_timeout=2s`, `send_timeout=15s`, `read_timeout=16s` alinean Nginx con FPM (`:165-167`).
- `request_slowlog_timeout=5s` y `slowlog=/proc/self/fd/2` dan visibilidad de scripts lentos (`:17-18`).
- `pm.status_path=/fpm-status` y `ping.path=/fpm-ping` existen, pero no están expuestos públicamente; hay que consultarlos desde dentro del contenedor.

Resultado en la ventana analizada:

| Señal | Resultado |
|---|---|
| `execution timed out` | **0** eventos en 03:47–04:47 UTC |
| `child exited` / `child started` | 0 / 0 en la ventana |
| `Slow HTTP request detected` | 100 entradas recientes, 419–565 ms; máx 805 ms en la consulta |
| Máximo histórico de petición lenta | 2.799 ms (probable cold start) |
| Access log Nginx | `rt=0.15–0.37 s`, `urt≈rt`, `ucs=-` |
| Transferencia por ruta | home ~20,5 KB; catálogo ~11,3 KB; producto ~9,6 KB; términos ~5,8 KB |
| Excepciones / errores Redis / APCu | 0 |

El umbral de warning es 400 ms (`APP_SLOW_REQUEST_MS`, `config/app.php`). Las entradas de 419–565 ms son el ruido normal de un `MISS` desde Bogotá; no indican bloqueo. El access log confirma que el tiempo de aplicación en el origen es menor que el TTFB del cliente, como corresponde a la RTT adicional.

### 2.5 Rate limiting

- Límite de lectura: **300/min** (`RATE_LIMIT_STOREFRONT_READ`, `config/store.php:32`).
- Búsqueda: **60/min** (`RATE_LIMIT_STOREFRONT_SEARCH`, `:33`).
- Sujeto: `user:<id>` si hay usuario, o `ip:<x-vercel-forwarded-for>` si es anónimo (`AppServiceProvider.php:127-153`).
- Store del limitador: Redis (`CACHE_LIMITER=redis`), por lo que el contador es compartido entre instancias.
- Los `HIT` de CDN no consumen cuota: solo las peticiones que llegan al middleware.
- La ventana es fija de 60 s. En la prueba principal, los 170 `MISS` quedaron por debajo de 300 y no hubo 429.
- En una ráfaga de cache-bust que superó el presupuesto dentro del mismo minuto, los logs registraron **100 respuestas 429** concentradas en ~1 s (`route=catalog.index`, duración 88–403 ms). El 429 no se cachea: la respuesta no lleva cabeceras públicas (Symfony aplica `no-cache, private` por defecto) y el middleware solo aplica cabeceras públicas a respuestas `200` sin cookies (`:173`).

Riesgo residual: el límite es por IP. Usuarios detrás de CGNAT, redes corporativas o salidas móviles compartidas pueden agotar 300 `MISS`/min entre varios dispositivos. Con el borde cálido el riesgo es bajo, pero un pico de tráfico nuevo (campaña, URL con query distinta, purga masiva) puede producir 429 legítimos.

### 2.6 Peso del HTML y recursos

| Elemento | v2 (`0f89b12`) | v3 (`bf2e4da`) |
|---|---:|---:|
| HTML crudo | 114.645 B | **99.298 B** |
| HTML gzip (servidor) | — | **20.529 B** |
| HTML brotli (servidor) | — | **17.230 B** |
| HTML gzip -9 local | 17.244 B | **16.591 B** |
| JSON `data-page` escapado | 36.713 B | **21.563 B** |
| JSON `data-page` decodificado | 22.139 B | **13.239 B** |
| Ziggy | 10.440 B | **1.540 B** (19 rutas) |
| `featuredDrops` | 7.155 B | **7.025 B** |
| `<script>` | 2 | 2 |
| `modulepreload` | 12 | 12 |
| Imágenes `<img>` | — | 13 etiquetas, 10 únicas, 686 KiB |
| `loading="lazy"` / `eager` | — | **0 / 9** |
| Preloads de imagen | 4 héroes + textura | **15 (11 únicas, ~731 KiB)** |

La reducción de Ziggy y de `data-page` es real y acerca el HTML al objetivo. Pero el coste visual se movió a las imágenes: el home precarga 15 imágenes, incluidas duplicaciones de los héroes y seis imágenes de producto/colaje que no son LCP, y no usa `loading="lazy"` en ninguna. En móvil, eso compite por ancho de banda con el primer render. **[VERIFICADO]**

También hay dos preloads de imagen repetidos para los mismos héroes: el HTML declara los cuatro héroes en el `<head>` y un componente vuelve a emitir preloads para ellos junto con las imágenes de producto. Es una duplicación evitable.

### 2.7 Neon: tamaño, configuración y consultas

**Tamaño (Neon, `neondb`):**

| Tabla | Tamaño | Filas vivas | Tuplas muertas | Seq scans | Index scans |
|---|---:|---:|---:|---:|---:|
| `cache` | 352 kB | 29 | 23 | 1.589 | 2.091 |
| `products` | 208 kB | 7 | 2 | 1.235 | 558 |
| `sessions` | 128 kB | 1 | 0 | 570 | 107 |
| `product_variants` | 104 kB | 15 | 0 | 545 | 319 |
| `carts` | 104 kB | 3 | 12 | 157 | 119 |
| `orders` | 72 kB | 0 | 0 | 29 | 17 |
| `inventory_movements` | 72 kB | 15 | 0 | 22 | 15 |
| `brands` | 64 kB | 5 | 0 | 481 | 66 |
| `users` | 64 kB | 3 | 1 | 103 | 39 |
| `gift_rules` | 64 kB | 2 | 0 | 306 | 0 |
| `cart_items` | 56 kB | 3 | 15 | 67 | 81 |
| `coupons` | 56 kB | 3 | 2 | 149 | 47 |
| `shipping_rates` | 48 kB | 4 | 0 | 162 | 0 |

Tamaño de base: `neondb` 10 MB; suma lógica de bases no-plantilla: 28 MB (incluye `neondb_test`).

**Configuración:**

- `max_connections=112`, `shared_buffers=128 MB`, `work_mem=4 MB`, `effective_cache_size=819 MB`.
- `statement_timeout=0`, `lock_timeout=0`, `idle_in_transaction_session_timeout=300.000 ms`.
- `jit=on`, `track_io_timing=off`.
- `autoscaling_limit_min_cu=0.25`, `autoscaling_limit_max_cu=0.25`, `suspend_timeout_seconds=0`, `pooler_enabled=false`.
- Compute `ep-rough-scene-bbbf2fz8`: `started_at=2026-12-05T15:09:29Z`, `last_active=2026-12-05T15:09:30Z`; se reinició al ejecutar la primera consulta tras inactividad.

**Salud:**

- Buffer hit 96,89 % en `neondb` (96,48 % en `neondb_test`), 0 deadlocks, 0 archivos temporales.
- `xact_commit=14.983`, `xact_rollback=362` medidos a las 04:44 UTC, antes del reinicio del compute de las 15:09:29 UTC.
- `pg_stat_statements` se reinició con el compute (04:19:19 UTC en la ventana medida y de nuevo a las 15:09:29 UTC); los conteos no representan el histórico completo.
- En la ventana medida, las consultas de aplicación se mantuvieron por debajo de 2 ms de media/máximo; las consultas lentas de `pg_stat_statements` eran de inspección de Neon, no del storefront.
- 5 conexiones totales en el momento de la consulta (1 idle, 4 activas, incluyendo las sesiones de inspección). El pool de PHP-FPM es de 10; `max_connections=112` deja margen, pero no hay pooler y cada instancia adicional multiplica conexiones.
- 79 índices, **50 con `idx_scan=0`**. Los más grandes son `products_name_trgm_idx` y `products_tagline_trgm_idx` (24 kB cada uno). Con 7 productos, el planner prefiere seq scan; no deben eliminarse a ciegas.

**Conclusión:** no hay un problema de consultas ni de tamaño. El riesgo está en el ciclo de vida del compute y en los timeouts ilimitados.

---

## 3. Hallazgos P0 (críticos)

### P0-1. Neon se suspende de inmediato y no tiene margen de CPU

**[VERIFICADO]**

Evidencia:

- `suspend_timeout_seconds=0` en el endpoint de producción: la suspensión es inmediata tras la última actividad.
- `autoscaling_limit_min_cu=0.25` y `autoscaling_limit_max_cu=0.25`: no hay autoescala; el compute siempre tiene el mínimo.
- El compute se reinició a las `15:09:29 UTC` al ejecutar la primera consulta tras un periodo de inactividad.
- La primera petición de una serie pagó hasta ~0,69 s de TTFB; las siguientes bajaron a 0,28–0,38 s. La primera petición de `/catalogo` pagó 0,54 s y las siguientes 0,27–0,38 s. Es consistente con reanudación, pero no se aisló del `MISS` de borde. **[HIPÓTESIS]**

Impacto: cada periodo de calma deja el compute suspendido. El primer `MISS` posterior paga la reanudación de Neon además del render. En un pico real, todas las peticiones que lleguen al origen compiten por 0,25 CU, que también deben atender el pool de 10 workers. No es un fallo de consultas: es un límite de capacidad y de política de suspensión.

**[RECOMENDACIÓN]**

1. Subir `suspend_timeout_seconds` a 300–600 s para amortizar la reanudación en tráfico intermitente.
2. Evaluar `autoscaling_limit_max_cu=0.5` si el tráfico previsto supera decenas de `MISS` por minuto; medir el coste antes de fijarlo.
3. Si el tráfico es continuo, mantener el compute caliente en horario comercial y suspender fuera de horario.
4. Medir por separado “primer `MISS` tras inactividad” y “`MISS` con compute caliente”; hoy se mezclan en las pruebas.

### P0-2. El origen se satura alrededor de 1 s bajo carga sostenida

**[VERIFICADO]**

Evidencia:

- 170 `MISS` en 12 s: TTFB p50 446 ms, p90 714 ms, p99 1.070 ms.
- 12 hilos con cache-bust durante 18 s: 220 respuestas, p50 0,971 s, p90 1,147 s, máx 2,062 s, 0 × 5xx.
- 10 workers FPM, `max_requests=400`, SSR por defecto activo y Nginx + PHP-FPM + Node en el mismo contenedor.
- No hubo timeouts ni errores; el síntoma es latencia, no caída.

Impacto: el borde protege el caso feliz, pero cualquier evento que fuerce `MISS` masivos (purga de tags, despliegue, cambio de TTL, campaña con URLs nuevas, oleada de usuarios con estado) empuja al origen hacia ~1 s. Sigue siendo aceptable para un catálogo pequeño, pero es el techo actual.

**[RECOMENDACIÓN]**

1. Medir consultas y tiempo de render por petición de origen (`DB::listen` o `X-Request-Duration`) para separar PHP, SSR y Neon.
2. Reducir trabajo en el camino `MISS`: evitar consultas duplicadas, mantener `home:payload`, `featured_drops`, `categories` y `product:<slug>` en Redis con los TTL actuales.
3. Evaluar desactivar SSR para páginas que ya se cachean en el borde; el HTML se hidrata en cliente y el sidecar Node compite por CPU. Medir A/B antes de cambiarlo.
4. Si el tráfico crece, separar el sidecar SSR del contenedor de PHP o subir el pool con memoria medida, no a ciegas.
5. Mantener `pm.max_children=10` hasta conocer el RSS real por worker; el contenedor no expone métricas de memoria en Hobby.

### P0-3. El rate limit por IP devuelve 429 en ráfagas de `MISS`

**[VERIFICADO]**

Evidencia:

- Límite de 300/min por sujeto (`config/store.php:32`), ventana fija.
- Los `HIT` no consumen; solo los `MISS`.
- Una ráfaga de cache-bust que superó 300 `MISS` en el mismo minuto produjo 100 respuestas 429 en ~1 s (`route=catalog.index`).
- El 429 no se cachea (`Cache-Control: no-cache, private`), lo cual es correcto.

Impacto: es una protección deliberada, pero el umbral es bajo para IP compartidas y para una purga que vacíe el borde. Un usuario legítimo detrás de CGNAT puede recibir 429 sin haber abusado.

**[RECOMENDACIÓN]**

1. Subir el límite de lectura a 600/min o usar dos ventanas (por segundo y por minuto) para absorber ráfagas sin bloquear navegación normal.
2. Mantener la búsqueda en 60/min y los límites de escritura actuales.
3. Si el tráfico anónimo es mayoritariamente de borde, evaluar limitar en Vercel (WAF/Firewall) y reservar el limitador de aplicación para escrituras y endpoints de estado.
4. Documentar que el 429 es esperado en pruebas de carga con cache-bust; no confundirlo con una caída.

---

## 4. Hallazgos P1

### P1-1. Observabilidad parcial: Sentry sin DSN y logs de 1 hora

**[VERIFICADO]**

- `/healthz` devuelve `"sentry":"unconfigured"`.
- No existe `SENTRY_DSN` en las variables de producción; solo `SENTRY_TRACES_SAMPLE_RATE`.
- Hobby retiene 1 hora de runtime logs y la consulta se corta en 100 entradas.
- `pm.status_path` y `slowlog` existen, pero no hay un colector que agregue percentiles ni alertas.

**[RECOMENDACIÓN]** Configurar `SENTRY_DSN` con muestreo 10–20 %, exportar los logs `vaprz_timing` a un colector con percentiles y añadir una alerta cuando el p99 de `MISS` supere 1,5 s durante 5 minutos. Sin eso, cada regresión se diagnostica con pruebas manuales.

### P1-2. El home precarga ~731 KiB de imágenes y no usa lazy loading

**[VERIFICADO]**

- 15 preloads de imagen, 11 únicas, ~731 KiB; los héroes se declaran dos veces.
- 13 `<img>`, 10 únicas, 686 KiB; 9 `eager` y 0 `lazy`.
- El HTML pesa 17,2 KB en brotli; las imágenes pesan ~40 veces más.

**[RECOMENDACIÓN]** Precargar solo el héroe LCP y la textura; mover el resto a `loading="lazy"` con `decoding="async"`; eliminar los preloads duplicados; servir `srcset`/`sizes` si hay variantes. Medir LCP en móvil real, no solo TTFB.

### P1-3. `statement_timeout=0` y `lock_timeout=0` en PostgreSQL

**[VERIFICADO]**

- Ambos valores están en 0 (sin límite) para el rol de aplicación.
- `idle_in_transaction_session_timeout=300.000 ms` protege transacciones ociosas, pero no consultas largas.
- El pool es de 10 workers y `max_connections=112`; una consulta patológica retiene una conexión hasta terminar.

**[RECOMENDACIÓN]** Fijar `statement_timeout` a 5–10 s y `lock_timeout` a 3–5 s para el rol de la aplicación. Un `MISS` que tarde más que eso ya es un fallo de experiencia; es mejor liberar la conexión y registrar el error.

### P1-4. `sessions` residual y cola muerta

**[VERIFICADO]**

- `SESSION_DRIVER=cookie`, pero la tabla `sessions` conserva 1 fila y 570 seq scans acumulados.
- `QUEUE_CONNECTION=sync`; no hay worker ni cron. `QueueDrainController` sigue existiendo y ejecuta `queue:work` dentro de una petición HTTP, pero no hay jobs encolados (`jobs=0`).
- `HealthController` solo comprueba la cola si el driver es `database`; con `sync` reporta `ok` sin consultar.

**[RECOMENDACIÓN]** Eliminar la tabla `sessions` si no hay plan de volver a `database`, o documentarla como legado. Eliminar `QueueDrainController` y la tabla `jobs` si la cola no se va a usar; si se va a usar, activar worker/cron y dejar de drenar por HTTP.

### P1-5. 50 índices sin uso y sobre-indexación relativa al volumen

**[VERIFICADO]**

- 79 índices en total; 50 con `idx_scan=0`.
- `products` tiene 9 índices para 7 filas; `orders` 8 para 0 filas.
- Los índices trigram son los más grandes entre los no usados (24 kB cada uno).

**[RECOMENDACIÓN]** No borrar en bloque: el planner prefiere seq scan con tablas de 7 filas. Revisar después de una carga representativa (miles de productos y órdenes) y eliminar solo los que sigan sin uso. Mientras tanto, es deuda de escritura, no un problema de latencia.

### P1-6. `trusted_proxies` y confianza en cabeceras de IP

**[VERIFICADO]** `config/app.php` incluye rangos privados en `trusted_proxies`; el limitador usa `x-vercel-forwarded-for` cuando la petición viene de un proxy confiable (`AppServiceProvider.php:155-170`). En Vercel la cabecera la fija la plataforma, pero conviene revisar que un despliegue fuera de Vercel no permita spoofing.

**[RECOMENDACIÓN]** Mantener la lista de proxies limitada a los rangos de Vercel y añadir un test que verifique que `X-Forwarded-For` externo no cambia el sujeto del limitador.

---

## 5. Hallazgos P2

| # | Hallazgo | Evidencia | Acción |
|---|---|---|---|
| P2-1 | Nonce CSP reutilizado en HTML cacheado | El HTML del borde incluye `nonce` y la cabecera CSP; todos los visitantes reciben el mismo nonce durante el TTL | Usar hashes CSP para los scripts inline o aceptar el trade-off y documentarlo; no es una fuga de sesión |
| P2-2 | Cabeceras congeladas en `HIT` | `x-ratelimit-remaining`, `x-request-id` y `nonce` son los del render original | Cosmético; no usar esas cabeceras para decisiones de cliente |
| P2-3 | `Vary` duplicado | Se observan dos líneas `vary: Accept-Encoding` y `X-Inertia, Accept-Encoding` | Unificar en una sola cabecera para limpieza |
| P2-4 | Sin pooler de Neon | `pooler_enabled=false`; cada instancia abre hasta 10 conexiones | Evaluar pooler si se escala a varias instancias |
| P2-5 | `jit=on` con 0.25 CU | PostgreSQL 18 con JIT en consultas triviales | Probar `jit=off` a nivel de rol si aparece ruido de p99 |
| P2-6 | Búsqueda `ilike '%term%'` con 4 ramas OR | `CatalogRepository` | Aceptable con 7 productos; migrar a `tsvector` a ~5.000 |
| P2-7 | `config:cache` en cada arranque | `docker/entrypoint.sh` | Aceptable; medir dentro del cold start |
| P2-8 | Runtime logs Hobby 1 h | API Vercel | Exportar a un colector externo para incidentes |
| P2-9 | `access.log=/dev/null` | `docker/zz-vercel.conf:21` | Correcto para stderr, pero sin retención local; el access log con tiempos va a stderr |

---

## 6. Estructura del backend y de los módulos

### 6.1 Mapa real

```
app/
├── Domains/                     70 archivos, 5.092 líneas
│   ├── Cart/          6 arch.     649 líneas
│   ├── Catalog/      14 arch.     994 líneas
│   ├── Identity/      7 arch.     413 líneas
│   ├── Inventory/     3 arch.     202 líneas
│   ├── Orders/        8 arch.     939 líneas
│   ├── Payments/      4 arch.     170 líneas
│   ├── Promotions/   12 arch.     752 líneas
│   ├── Shared/       11 arch.     703 líneas
│   └── Shipping/      5 arch.     270 líneas
├── Http/Controllers/  26 controladores
│   ├── Storefront/  Admin/  Checkout/  Internal/  Auth/  Settings/
├── Http/Middleware/   EnsureAdmin, HandleInertiaRequests, RequestContext, SecurityHeaders, OptionalStorefrontSession
├── Http/Support/      StorefrontInertiaContext, StorefrontStateCookies
└── Providers/         AppServiceProvider, TypeScriptTransformer
```

Total `app/`: 123 archivos PHP, 8.168 líneas. Los archivos más grandes son `CartService` (~13,8 KB), `PlaceOrderAction` (~13,1 KB), `StorefrontCache` (~11,7 KB), `PromotionEngineService` (~11,0 KB) y `StorefrontInertiaContext` (~8,5 KB).

**Fortalezas [VERIFICADO]:**

- Separación real por dominio: `Route → Controller → Service/Action → Repository/Model`, con DTOs (`spatie/laravel-data`) y FormRequest.
- Controladores delgados; el checkout usa transacción, bloqueo de fila e idempotencia.
- `CatalogRepository` precarga `brand`, `category` y `variants`; `preventLazyLoading()` activo. **No hay N+1 en catálogo.**
- Caché por épocas de dominio con L0 en request, L1 APCu y L2 Redis (`StorefrontCache.php:14-26,93-170`).
- Invalidación por tags en el borde (`VercelEdgeCachePurger.php:18-122`) y TTLs diferenciados por tipo de página.
- CI presente (`tests.yml`, `lint.yml`, `staging.yml`), Pint y Larastan nivel 5.

### 6.2 Deuda estructural

| Problema | Evidencia | Consecuencia |
|---|---|---|
| Un contenedor para Nginx + FPM + SSR | `docker/entrypoint.sh:44-67` | CPU compartida; una ráfaga afecta a los tres procesos |
| Utilidad estática global como caché | `StorefrontCache` (~11,7 KB), usada por 5 dominios | Difícil de testear/sustituir |
| Servicios grandes | `CartService` 13,8 KB, `PlaceOrderAction` 13,1 KB, `PromotionEngineService` 11,0 KB | Responsabilidades mezcladas |
| Subsistemas residuales | `sessions`, `jobs`, `QueueDrainController` | Confusión operativa |
| `AppServiceProvider` con muchas responsabilidades | `AppServiceProvider.php:36-52` | Proxies, lazy loading, slow query, HTTPS, patrones, 8 limitadores y flush de memoria en un `boot()` |
| Convención mixta de carpetas | `app/Domains/*`, `app/Http/Controllers/*`, `app/Models/User.php` | Inconsistencia para nuevos desarrolladores |

### 6.3 Evaluación global

La arquitectura de código **no está mal**: dominios delimitados, DTOs, transacciones, índices, caché por épocas, invalidación por tags, CI y tests. El problema es de **capacidad y ciclo de vida**: un único contenedor, un pool de 10 workers, un sidecar SSR opcional y un Neon que se suspende de inmediato con 0,25 CU. Refactorizar `CartService` no mejora la latencia; ajustar Neon, medir el render y aligerar el payload sí.

---

## 7. Plan de remediación priorizado

### Fase 0 — Capacidad y ciclo de vida de Neon (hoy, 1–2 h)

1. Subir `suspend_timeout_seconds` a 300–600 s.
2. Evaluar `autoscaling_limit_max_cu=0.5` para producción; medir coste y latencia antes de fijarlo.
3. Fijar `statement_timeout=8s` y `lock_timeout=5s` para el rol de la aplicación.
4. Verificar el primer `MISS` tras 10 minutos de inactividad antes y después del cambio.

**Verificación:** una petición con cache-bust tras inactividad debe bajar de ~0,7 s a <0,5 s de TTFB, y el compute no debe reiniciarse en cada ráfaga. Repetir la prueba de 595 peticiones y confirmar 0 timeouts.

### Fase 1 — Payload y borde (1–2 días)

1. Precargar solo el héroe LCP y la textura; eliminar preloads duplicados.
2. Añadir `loading="lazy"` y `decoding="async"` a las imágenes bajo el pliegue.
3. Revisar `srcset`/`sizes` y el peso de los WebP de producto.
4. Mantener TTL 300/900 y tags; documentar la canonicalización de UTM.
5. Decidir el trade-off del nonce CSP en HTML cacheado (hash o aceptación documentada).

**Verificación:** imágenes precargadas < 450 KiB; `data-page` < 18 KB escapado; LCP móvil medido con throttling; sin regresiones de `HIT`.

### Fase 2 — Observabilidad y limpieza (3–5 días)

1. Configurar `SENTRY_DSN` con muestreo 10–20 % y alertas de p99.
2. Exportar logs `vaprz_timing` a un colector con percentiles.
3. Eliminar `QueueDrainController`, `jobs` y `sessions` si no se usan.
4. Revisar los 50 índices sin uso después de una carga representativa.
5. Revisar `trusted_proxies` y añadir un test de spoofing de IP.
6. Considerar pooler de Neon si se escala horizontalmente.

**Verificación:** alerta de p99 funcionando; 0 referencias a la cola muerta; tablas residuales eliminadas o documentadas; test de IP en CI.

### Fase 3 — Estructura (1–2 semanas, opcional)

1. Extraer props compartidas a `StorefrontContext` (ya iniciado).
2. Descomponer `CartService`.
3. `User` → `Domains/Identity/Models`.
4. Búsqueda full-text a ~5.000 productos.
5. Medir el coste real del SSR y decidir si se mantiene en el camino crítico.

---

## 8. Métricas objetivo

| Métrica | v3 medido | Objetivo |
|---|---|---|
| TTFB home `HIT` (16 hilos) | p50 152 ms / p90 335 ms | p90 < 300 ms |
| TTFB `MISS` (8 hilos) | p50 446 ms / p99 1.070 ms | p99 < 800 ms |
| Saturación 12 hilos | p50 0,971 s / máx 2,062 s | p50 < 0,8 s, 0 × 5xx |
| Workers FPM terminados | 0 | 0 |
| Peticiones al origen por visita anónima | 1 cada 300 s por URL (legal 3600 s) | mantener |
| HTML home (brotli) | 17,2 KB | < 15 KB |
| `data-page` | 21,6 KB escapado / 13,2 KB JSON | < 18 KB escapado |
| Imágenes precargadas | ~731 KiB | < 450 KiB |
| 429 en navegación normal | 0 | 0; solo bajo abuso o ráfaga > 600/min |
| Consultas de aplicación | < 2 ms | mantener |
| Cobertura de trazas | 0 % (Sentry sin DSN) | 10–20 % |
| Suspensión de Neon | 0 s (inmediata) | 300–600 s |

---

## 9. Preguntas abiertas

1. ¿Cuál es la memoria y vCPU reales del contenedor en Vercel? Determina si `pm.max_children=10` es correcto y si el SSR cabe en el mismo espacio.
2. ¿El tráfico previsto justifica 0,5 CU en Neon y una suspensión de 300–600 s? Falta medir consumo real; el endpoint de consumo por proyecto exige plan pago.
3. ¿El SSR aporta algo en el camino `MISS` si el HTML ya se cachea en el borde? Un A/B con SSR apagado daría el dato.
4. ¿Se acepta reemplazar el nonce CSP por hashes para poder cachear HTML sin reutilizar nonce?
5. ¿Cuál es el LCP real en móvil? El TTFB es sano, pero las imágenes dominan el peso.
6. ¿El límite de 300/min por IP es suficiente para el tráfico esperado detrás de CGNAT? La prueba demuestra que una ráfaga de `MISS` lo agota.
7. ¿Se van a usar la cola y la tabla `sessions` en el corto plazo? Si no, conviene eliminarlas.

---

## Anexo — Reproducción

```bash
# Latencia base (TLS nuevo por invocación)
curl -sS -o /dev/null -w 'ttfb=%{time_starttransfer} total=%{time_total}\n' \
  https://vape-house-ten.vercel.app/

# Estado de caché y cookies
curl -sS -D - -o /dev/null https://vape-house-ten.vercel.app/ \
  | grep -iE 'cache-control|x-vercel-cache|age|set-cookie|x-ratelimit'

# Forzar MISS (query string única)
curl -sS -o /dev/null -w '%{http_code} %{time_starttransfer}\n' \
  "https://vape-house-ten.vercel.app/catalogo?nc=$RANDOM"

# Variantes de compresión
curl -sS -o /dev/null -w 'gzip=%{size_download}\n' -H 'Accept-Encoding: gzip' \
  https://vape-house-ten.vercel.app/
curl -sS -o /dev/null -w 'br=%{size_download}\n' -H 'Accept-Encoding: br' \
  https://vape-house-ten.vercel.app/

# Peso real del HTML
curl -sS --compressed https://vape-house-ten.vercel.app/ -o home.html
wc -c home.html && gzip -9 -c home.html | wc -c

# Salud y rutas de control
curl -sS https://vape-house-ten.vercel.app/healthz
curl -sS -o /dev/null -w '%{http_code} %{size_download}\n' \
  https://vape-house-ten.vercel.app/sitemap.xml

# Prueba de carga reproducible (solo GET, keep-alive)
python3 /tmp/opencode/load2.py

# Saturación con cache-bust
python3 /tmp/opencode/stress.py

# Neon: tamaño, tuplas muertas e índices sin uso
# select relname, n_live_tup, n_dead_tup, pg_size_pretty(pg_total_relation_size(relid))
# from pg_stat_user_tables order by pg_total_relation_size(relid) desc;
# select count(*) filter (where idx_scan=0) as unused, count(*) as total
# from pg_stat_user_indexes;
```

**Nota metodológica:** la prueba se ejecutó desde una conexión residencial en Bogotá, con keep-alive por hilo y sin cookies de sesión. El cliente y el origen están separados por ~3.500 km (Bogotá–`iad1`); el TTFB incluye la RTT del borde. Las fases `hit` y `origin` se separaron deliberadamente con `?nc=` para distinguir CDN de contenedor. La prueba de saturación usó 12 hilos y cache-bust para medir el techo del origen, no el tráfico normal. No se probaron escrituras, checkout, usuarios autenticados ni carrito con estado. Las métricas de Neon corresponden a la ventana de análisis y a una verificación posterior; `pg_stat_statements` se reinicia con el compute y no representa el histórico completo.
