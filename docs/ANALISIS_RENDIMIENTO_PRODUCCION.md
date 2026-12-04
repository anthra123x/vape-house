# Análisis de rendimiento, entrega y base de datos — VAPRZ (v2)

**Fecha de actualización:** 2026-12-04 (01:30–01:45 UTC)
**Commit analizado:** `0f89b12` (`perf(ui): optimize preview WebPs and synchronize animations with image decode`)
**Producción:** `https://vape-house-ten.vercel.app`
**Deployment activo:** `dpl_EU5x3C69nNYMKCaD46eXGpx9ax4Q` (READY, tipo `LAMBDAS`, framework `container`, región `iad1`)
**Base de datos:** Neon `silent-mode-80596166` / `br-broad-frost-bbfxdktt` / `neondb`, `aws-us-east-1`, PostgreSQL 18.7, compute `0.25–0.25 CU`
**Plan Vercel:** Hobby (retención de runtime logs: 1 hora; sin Observability Plus)

Este documento es de solo análisis. No se modificó código de la aplicación. Se ejecutó una prueba de carga controlada (solo GET, sin escrituras) contra producción.

---

## 0. Cambios respecto a la v1

La v1 se hizo sobre `d51505c`. Desde entonces se desplegaron `cfda5e0`, `cef2940` y `0f89b12`. Varios hallazgos P0/P1 de la v1 ya están resueltos o atenuados:

| Hallazgo v1 | Estado en v2 | Evidencia |
|---|---|---|
| P0-1: no existe caché de HTML | **Resuelto** para visitantes anónimos | `x-vercel-cache: HIT/STALE`, `age > 0`, `Cache-Control: public` |
| P1-8: tres cookies por respuesta | **Resuelto** en GET anónimos | 0 `Set-Cookie`; 0 `vaprz_session`/`XSRF-TOKEN` en HTML |
| P0-3: Ziggy duplicado (~34 KB) | **Resuelto** (duplicación); queda 1 copia de 10,4 KB | 1 sola prop `ziggy`; sin `<script>const Ziggy=` inline |
| P0-5: access log sin tiempos | **Resuelto** | `log_format vaprz_timing` con `rt`, `urt`, `ucs`, `rid` (`docker/nginx.conf.template:26-29`) |
| P0-2: `pm.max_children=20` | **Ajustado a 10** | `docker/zz-vercel.conf:8` |
| P1-5: inventario no invalidaba promociones | **Resuelto** | `InventoryService.php:68,89,137` invalida `promotions` |
| P1-3: home con 5 fuentes separadas | **Resuelto** | `HomePayloadService` cachea un único `home:payload:v1` |
| P2-12: SSR sin timeout | **Resuelto** | `InertiaHttpGateway` con `connectTimeout(0.5)` y `timeout(2.0)` |
| P1-2: carrito en todas las vistas | **Atenuado** | stateless devuelve `CartData::blank()` sin consultar SQL |

Lo que **sigue siendo cierto** y es el foco de esta v2: el origen es un único contenedor compartido por Nginx, PHP-FPM y Node SSR; el TTL del borde es corto (60 s); el rate limit es por IP y por instancia; y una ráfaga corta deja workers de PHP-FPM terminando por `request_terminate_timeout` a los 30 s.

---

## 1. Resumen ejecutivo

El sitio mejoró de forma sustancial en la capa de entrega. La prueba de carga de 519 peticiones en 33 s (≈935 req/min, 16 conexiones concurrentes) terminó con **519/519 respuestas 200**, sin 429 y sin 5xx. El borde absorbió el 68 % del tráfico (`HIT`), y las peticiones que sí llegaron al origen se sirvieron en **20–70 ms** según el access log de Nginx.

Pero quedan tres problemas reales, en orden de impacto:

1. **El origen se degrada de forma desproporcionada ante ráfagas cortas. [VERIFICADO]** Tras la prueba de carga, PHP-FPM registró **5 workers terminados por `request_terminate_timeout` a los 30,5–30,9 s** (y 12 en la prueba previa, hasta 39,4 s), con `script ''` y `request: " "`. No hubo consultas lentas, locks ni deadlocks en Neon (máx. 58 ms, 0 locks). La firma apunta a workers bloqueados en la lectura de la petición FastCGI o al ciclo de congelación/descongelación del contenedor, no a la base de datos.
2. **El borde solo cubre 60 s y solo tráfico anónimo sin cookies. [VERIFICADO]** Cada URL se revalida al origen cada minuto; cualquier query string distinta (UTM, filtros, búsqueda) es un `MISS`; y todo usuario con carrito/sesión va directo al contenedor. El origen sigue siendo el cuello de botella en un pico real.
3. **La observabilidad es insuficiente para diagnosticar el punto 1. [VERIFICADO]** Hobby retiene 1 hora de logs, el runtime log no incluye estado HTTP por petición y PHP-FPM no expone `pm.status_path` ni `slowlog`. El access log de Nginx ya tiene tiempos, pero no hay métricas agregadas ni percentiles.

La base de datos **no es el problema**: 7 productos, 15 variantes, 0 órdenes, 96,93 % de buffer hit, 0 deadlocks, 0 archivos temporales y consultas de aplicación por debajo de 5 ms de media. Su arquitectura es correcta para el volumen actual, aunque está sobre-indexada para el tamaño de los datos.

### Números clave (v2)

| Métrica | Valor medido |
|---|---|
| Peticiones de la prueba | 519 en 33,3 s (≈935 req/min) |
| Respuestas | 519 × 200; 0 × 429; 0 × 5xx |
| Distribución de caché | 351 `HIT` / 168 `MISS` |
| TTFB `HIT` (16 hilos) | p50 **207 ms**, p90 367 ms, p99 1.659 ms |
| TTFB `MISS` (8 hilos, cache-bust) | p50 **290 ms**, p90 853 ms, p99 2.203 ms |
| TTFB `MISS` en calentamiento | p50 352 ms, p99 2.471 ms |
| Origen en Nginx (`rt=`) | 0,022–0,067 s en las muestras |
| Consulta más lenta en Neon | 58,1 ms (health check), 37,7 ms (insert en `cache`) |
| Workers FPM terminados | 5 eventos de 30,6–30,9 s tras la prueba |
| HTML del home | 114.645 B crudo / **17.244 B gzip** |
| `data-page` | 36.713 B escapado / 22.139 B JSON (mayor bloque del HTML) |

---

## 2. Evidencia recolectada

### 2.1 Entorno verificado

| Componente | Valor | Fuente |
|---|---|---|
| Framework | `laravel/framework ^12`, `inertiajs/inertia-laravel ^2` | `composer.json` |
| Runtime | Contenedor Docker: Nginx + PHP-FPM + Node SSR en el mismo contenedor | `Dockerfile.vercel`, `docker/entrypoint.sh:37-56` |
| Región | `iad1` única | `vercel.json` |
| Tipo de deployment | `LAMBDAS`, framework `container` | API Vercel |
| PHP-FPM | `pm=dynamic`, `max_children=10`, `start_servers=2`, `max_spare_servers=4`, `max_requests=400`, `request_terminate_timeout=30s` | `docker/zz-vercel.conf:7-13` |
| PHP | `memory_limit=128M`, OPcache/JIT, APCu 64M | `docker/php.ini` |
| Nginx | `fastcgi_keep_conn on`, `fastcgi_read_timeout 60s` | `docker/nginx.conf.template:131,139` |
| Caché | `CACHE_STORE=database`, `CACHE_LIMITER=apc`, `CACHE_STOREFRONT_L1=apc`, `DATA_CACHE_STORE=file` | env de producción |
| Sesión | `SESSION_DRIVER=cookie` | env de producción |
| Cola | `QUEUE_CONNECTION=database`, `QUEUE_WORKER_ENABLED=false`, sin cron | env + `vercel.json` |
| SSR | `INERTIA_SSR_ENABLED=true`, gateway `127.0.0.1:13714` | env + `docker/entrypoint.sh:23,37-38` |
| BD | Neon free, 0,25 CU fijas, `us-east-1`, PostgreSQL 18.7 | API Neon |
| Extensiones | `pg_trgm`, `pg_stat_statements` | consulta a Neon |

### 2.2 Prueba de carga

Metodología: cliente en Bogotá, HTTP/2 con keep-alive por hilo, solo `GET`, sin cookies de sesión. Tres fases:

- `warm`: 6 hilos × 8 s, URLs sin cache-bust.
- `hit`: 16 hilos × 12 s, URLs sin cache-bust (tráfico tipo visitante).
- `origin`: 8 hilos × 12 s, `?nc=<aleatorio>` para forzar `MISS` y medir el contenedor.

| Fase | n | Códigos | Caché | TTFB p50 | p90 | p99 | Total p50 / máx |
|---|---:|---|---|---:|---:|---:|---:|
| `warm` | 72 | 200 × 72 | 66 HIT / 6 MISS | 352 ms | 999 ms | 2.471 ms | 500 / 2.932 ms |
| `hit` | 285 | 200 × 285 | 285 HIT | **207 ms** | 367 ms | 1.659 ms | 573 / 2.485 ms |
| `origin` | 162 | 200 × 162 | 162 MISS | **290 ms** | 853 ms | 2.203 ms | 489 / 3.149 ms |

Por URL (TTFB p50 / p90):

| URL | `hit` | `origin` |
|---|---|---|
| `/` | 217 / 367 ms | 302 / 1.362 ms |
| `/catalogo` | 211 / 313 ms | 281 / 578 ms |
| `/productos/elf-bar-bc10000-black-edition` | 206 / 425 ms | 326 / 709 ms |
| `/productos/lost-mary-mt15000-turbo` | 204 / 322 ms | 280 / 853 ms |
| `/terminos` | 204 / 467 ms | 279 / 1.272 ms |

Lectura: el caso `HIT` es sano y estable. El caso `MISS` tiene una **cola** (p99 ≈ 2,2 s) que no aparece en la media y que el usuario percibe como “a veces tarda”. No hubo errores visibles, pero la cola es el síntoma que hay que vigilar.

### 2.3 Encabezados actuales (GET anónimo)

```
cache-control: max-age=0, public
x-vercel-cache: HIT        (también se observó STALE con age > 0)
age: 24
vary: Accept-Encoding
vary: X-Inertia, Accept-Encoding
x-ratelimit-limit: 180
```

El middleware aplica `public, max-age=0, s-maxage=60, stale-while-revalidate=300` (`OptionalStorefrontSessionMiddleware.php:108-118`); Vercel normaliza el encabezado a `max-age=0, public` y conserva el comportamiento de CDN. **No hay `Set-Cookie`** en estas respuestas. La ruta stateful (con sesión/carrito) sigue recibiendo `no-cache, private`, que es lo correcto.

### 2.4 Señal de PHP-FPM (el hallazgo más importante)

Tras la prueba de 519 peticiones, Vercel registró:

```
[04-Dec-2026 01:40:53] WARNING: [pool www] child 141, script '' (request: " ")
execution timed out (30.767360 sec), terminating
```

Cinco workers con tiempos de 30,56–30,88 s, todos en el mismo segundo. En la prueba anterior (60 peticiones, 32 concurrentes, con un slug 404 inválido) fueron 12 eventos entre 32,8 y 39,4 s. **La causa no es la base de datos**: en la misma ventana, Neon mostraba 0 locks no concedidos, 0 deadlocks, 0 archivos temporales y una consulta máxima de 58 ms. El access log de Nginx muestra `rt=0.022–0.067` para las peticiones de origen.

Interpretación etiquetada:

- **[VERIFICADO]** PHP-FPM termina workers por `request_terminate_timeout=30s` después de una ráfaga corta. La firma `script ''` + `request: " "` indica que el worker no estaba ejecutando el script de la aplicación, sino bloqueado antes de leer la petición completa (etapa de lectura de cabeceras FastCGI) o atrapado por un salto de reloj del contenedor.
- **[HIPÓTESIS principal]** La combinación `fastcgi_keep_conn on` + `fastcgi_read_timeout 60s` + `request_terminate_timeout 30s` + `pm.max_children=10` deja conexiones FastCGI mantenidas/parciales que inmovilizan workers; al agotarse los 10, las peticiones siguientes esperan y el timeout de 30 s las mata.
- **[HIPÓTESIS alternativa]** El runtime de contenedor de Vercel congela la instancia entre invocaciones; al reanudarla, el reloj de pared avanzó y PHP-FPM cree que el worker lleva 30 s. El patrón “5 workers exactamente a los 30,7 s, justo al terminar la ráfaga” encaja mejor con la primera hipótesis.
- **[VERIFICADO]** En las pruebas no hubo 5xx ni 429 visibles para el cliente. Es un riesgo latente: si los workers bloqueados coinciden con usuarios reales, esos usuarios ven espera o error.

### 2.5 Consola y observabilidad de Vercel

| Señal | Resultado |
|---|---|
| Runtime errors (30 min) | Ninguno |
| Runtime logs | Accesibles; retención Hobby 1 h; tope de 100 entradas por consulta |
| Timeouts FPM | 5 eventos tras la prueba (30,56–30,88 s) |
| `child started` / `exited on signal 15` | 5/5 en la misma ventana |
| Access log Nginx | Presente con `rt`, `urt`, `ucs`, `rid`; útil |
| Errores históricos | Grupo “Application exited with code 1” (32 eventos) en el deployment antiguo `dpl_9kip...`, no en el activo |
| Deployment | READY, commit `0f89b12`, alias `vape-house-ten.vercel.app` |
| Cron | No configurado en `vercel.json` |

Limitaciones: sin `pm.status_path`, sin `slowlog` de FPM y sin métricas de CPU/memoria por contenedor en el plan actual. El runtime log tampoco trae el código HTTP por entrada, así que un 499/502 solo se detecta por el access log.

### 2.6 Composición actual del HTML

| Elemento | v1 (`d51505c`) | v2 (`0f89b12`) |
|---|---:|---:|
| HTML crudo | 152.151 B | **114.645 B** |
| HTML gzip | 24.811 B | **17.244 B** |
| JSON `data-page` (atributo escapado) | 28.373 B | **36.713 B** |
| JSON `data-page` (decodificado) | — | **22.139 B** |
| Ziggy en `data-page` | 17.470 B | **10.440 B** (una sola copia) |
| `<script>const Ziggy=` inline | ~17.000 B | 0 |
| `modulepreload` | 14 | 12 |
| `Set-Cookie` | 3 | 0 |

La duplicación de Ziggy desapareció y el HTML bajó ~25 %. Ziggy sigue siendo la prop más grande (10.440 B JSON; ~18 KB al escaparse dentro del atributo), seguida de `featuredDrops` (7.155 B) y `store` (548 B). El `data-page` total es 36.713 B escapado / 22.139 B decodificado: conviene revisar qué props pueden resolverse en cliente o cargarse de forma diferida.

### 2.7 Arquitectura de la base de datos en producción

**Tamaño y distribución (Neon, `neondb`):**

| Tabla | Tamaño | Filas vivas | Seq scans | Index scans |
|---|---:|---:|---:|---:|
| `cache` | 352 kB | 29 | 1.586 | 2.060 |
| `products` | 208 kB | 7 | 936 | 558 |
| `sessions` | 128 kB | 1 | 570 | 105 |
| `carts` | 104 kB | 3 | 152 | 119 |
| `product_variants` | 104 kB | 15 | 459 | 319 |
| `orders` | 72 kB | 0 | 28 | 17 |
| `inventory_movements` | 72 kB | 15 | 22 | 15 |
| `cache_locks` | 48 kB | 0 | 431 | 63 |

**Configuración:** `max_connections=112`, `shared_buffers=128MB`, `work_mem=4MB`, `effective_cache_size=819MB`, 0,25 CU fijos (sin autoescala). Buffer hit 96,93 %, 0 deadlocks, 0 archivos temporales.

**Índices y claves:**

- 22 foreign keys, **todas con índice** (0 FKs sin índice).
- `products` tiene 9 índices para 7 filas; `orders` 8 índices para 0 filas. No es un problema hoy, pero es amplificación de escritura cuando el catálogo y las órdenes crezcan.
- Muchos índices con `idx_scan=0` son consecuencia del tamaño ínfimo de las tablas (el planner prefiere seq scan). No deben eliminarse a ciegas.
- `pg_trgm` y `pg_stat_statements` instalados. La búsqueda `ilike '%term%'` es aceptable con 7 productos; a partir de ~5.000 conviene `tsvector`.
- `cache_locks` acumula 47 tuplas muertas con 0 filas vivas: churn de `Cache::lock` (`StorefrontCache.php:140`), no un lock activo.
- La tabla `sessions` existe con 1 fila aunque `SESSION_DRIVER=cookie`: configuración residual.
- `orders`, `order_items`, `jobs`, `failed_jobs` y `payment_webhook_events` están vacías. **La ruta de checkout no está ejercitada en producción**; la prueba de carga no la cubre.

**Consultas:** el `pg_stat_statements` de Neon está dominado por sus propias consultas de monitoreo (`neon_perf_counters`, `health_check`). Las consultas de la aplicación son:

| Consulta | Llamadas | Media | Máx |
|---|---:|---:|---:|
| `INSERT INTO health_check ... ON CONFLICT` | 13 | 4,59 ms | 58,1 ms |
| `INSERT INTO cache ... ON CONFLICT` | 13 | 3,72 ms | 37,7 ms |
| Resto de aplicación | — | < 1 ms | < 5 ms |

Conclusión: **no hay un problema de base de datos** en el volumen actual. El costo está en el contenedor y en la entrega.

### 2.8 Qué sigue igual respecto a la v1

- Un solo contenedor para Nginx, PHP-FPM y Node SSR (`docker/entrypoint.sh:37-56`).
- `CACHE_STORE=database`: cada lectura de caché es un round-trip a Neon.
- `Cache::lock(...)->block(3)` por cada clave fría (`StorefrontCache.php:133-170`).
- Rate limit de storefront 180/min por IP, guardado en APCu (`AppServiceProvider.php:161-169`), por instancia.
- El panel admin sigue sin caché (`AdminDashboardService.php`).
- La cola sigue configurada pero sin worker; `QueueDrainController` ejecuta `queue:work` dentro de una petición HTTP.

---

## 3. Hallazgos P0 (críticos)

### P0-1. Los workers de PHP-FPM se bloquean y mueren a los 30 s tras una ráfaga

**[VERIFICADO]** (síntoma) + **[HIPÓTESIS]** (causa)

Evidencia:

- 5 workers terminados a los 30,56–30,88 s justo al final de la prueba de 519 peticiones.
- 12 workers terminados entre 32,8 y 39,4 s en la prueba previa.
- `script '' (request: " ")`, es decir, el worker no estaba ejecutando el script de la aplicación cuando se agotó el timeout.
- Neon sin locks, sin deadlocks, sin consultas > 58 ms; Nginx sirviendo el origen en 20–70 ms.
- `pm.max_children=10` (`docker/zz-vercel.conf:8`), `request_terminate_timeout=30s` (`:13`), `fastcgi_keep_conn on` (`docker/nginx.conf.template:131`), `fastcgi_read_timeout 60s` (`:139`).

Impacto: con 10 workers, 10 conexiones FastCGI inmovilizadas equivalen a una caída total del origen. El borde lo enmascara mientras haya `HIT`, pero cualquier oleada de `MISS` (revalidación cada 60 s, query strings nuevas, usuarios con carrito) puede coincidir con los workers bloqueados.

**[RECOMENDACIÓN]**

1. Quitar `fastcgi_keep_conn on` (o bajarlo a `off`) y dejar que Nginx abra una conexión por petición; es la causa más probable y el cambio de menor riesgo.
2. Bajar `request_terminate_timeout` a 10–15 s para liberar workers antes; 30 s es demasiado para una página HTML.
3. Alinear `fastcgi_read_timeout` (hoy 60 s) con el timeout de FPM.
4. Añadir `pm.status_path = /fpm-status` y `slowlog`/`request_slowlog_timeout = 5s`; exponer el status solo en loopback y consultarlo desde un health check interno.
5. Medir RSS real por worker y fijar `pm.max_children` según memoria disponible; con ~40–60 MB por worker y 1 GB, 8–10 es el techo. Evaluar `pm=static` con 6–8 si el tráfico es estable.
6. Instrumentar el contenedor (CPU/memoria) para distinguir “FPM bloqueado” de “contenedor congelado por Vercel”.

### P0-2. El TTL del borde (60 s) y las variantes de URL dejan al origen expuesto

**[VERIFICADO]**

- `s-maxage=60`, `stale-while-revalidate=300` (`OptionalStorefrontSessionMiddleware.php:108-118`).
- Cualquier query string distinta genera un `MISS` (comprobado con `?nc=`): 162/162 peticiones fueron al origen.
- Usuarios con cookie de carrito/sesión no son stateless y van siempre al contenedor.
- El `MISS` tiene p99 ≈ 2,2 s y máx ≈ 3,1 s.

Impacto: en un pico real, el 100 % de las URLs nuevas o parametrizadas (campañas UTM, filtros, búsquedas) cae sobre un solo contenedor. El `HIT` protege el caso feliz, no el pico.

**[RECOMENDACIÓN]**

1. Subir `s-maxage` a 300–600 s para páginas de catálogo/producto que cambian poco, manteniendo `stale-while-revalidate`.
2. Invalidar por URL/tag al cambiar catálogo, stock o promociones (Vercel Cache Tags o purge por path) en lugar de depender solo de un TTL corto.
3. Normalizar/ignorar query params de marketing en la clave de caché (o redirigir a URL canónica) para que UTM no genere `MISS`.
4. Mantener `no-cache, private` para stateful; el carrito debe resolverse en cliente o por endpoint dedicado.

### P0-3. Rate limiting por IP y por instancia

**[VERIFICADO]**

- `storefront-read`: 180/min por IP; búsqueda 45/min (`AppServiceProvider.php:161-169`).
- `CACHE_LIMITER=apc`: el contador vive en la memoria de cada contenedor.
- El header confirma `x-ratelimit-limit: 180`.
- La prueba generó 162 peticiones de origen en 12 s sin 429; el margen es estrecho.

Impacto: usuarios detrás de CGNAT/corporativo/móvil comparten IP y pueden recibir 429 con poco tráfico; con varias instancias el límite efectivo se multiplica y deja de proteger.

**[RECOMENDACIÓN]** Mover el store de limitadores a Redis/Upstash (o a la tabla `cache` si se acepta el costo) y subir el límite de lectura a un valor alineado con el número de assets/navegaciones por sesión. Mantener APCu solo como L1 de lectura.

### P0-4. Observabilidad insuficiente para el punto P0-1

**[VERIFICADO]**

- Hobby retiene 1 hora de runtime logs y la consulta se corta en 100 entradas.
- No hay `pm.status_path` ni `slowlog`.
- El runtime log no incluye el código HTTP por petición.
- `APP_SLOW_REQUEST_MS=400` y `DB_SLOW_QUERY_MS=80` (`config/app.php:128,130`): umbrales razonables, pero sin agregación ni percentiles.

**[RECOMENDACIÓN]** Activar Sentry performance (ya instalado) con muestreo 10–20 %, exportar los logs `vaprz_timing` a un colector con percentiles, y añadir el status de FPM. Sin esto, P0-1 se diagnostica a ciegas.

### P0-5. Cold start de la primera petición

**[VERIFICADO]** (diferencia) / **[HIPÓTESIS]** (causa)

- La primera petición de una ráfaga pagó hasta ~2,5 s de TTFB; las siguientes bajaron a 0,2–0,4 s.
- `config:cache` se ejecuta en cada arranque (`docker/entrypoint.sh:26`), APCu arranca vacío y Neon tiene 0,25 CU fijos.

**[RECOMENDACIÓN]** Precalentar las claves de storefront al arrancar, mantener Neon `always-on` si el tráfico es continuo y medir la reanudación por separado.

---

## 4. Hallazgos P1

### P1-1. `CACHE_STORE=database` y un lock distribuido por clave fría

**[VERIFICADO]** `StorefrontCache::remember()` consulta APCu, luego `Cache::get()` (SELECT en `cache`) y, si falla, toma `Cache::lock("lock:...", 10)->block(3)` (`StorefrontCache.php:92-170`). Cada clave fría cuesta SELECT + INSERT + DELETE; `cache_locks` muestra 47 tuplas muertas y 431 seq scans con 0 filas vivas.

**[RECOMENDACIÓN]** Redis/Upstash como L2, o `file` + APCu; reservar el lock para claves caras (home, catálogo) y no para todas. Medir queries por request con `DB::listen` en staging.

### P1-2. `data-page` de 36,7 KB y Ziggy de 10,4 KB

**[VERIFICADO]** El HTML bajó a 17,2 KB gzip, pero el atributo `data-page` mide 36.713 B escapado (22.139 B JSON decodificado). Ziggy es la mayor prop individual (10.440 B), seguida de `featuredDrops` (7.155 B).

**[RECOMENDACIÓN]** Auditar las props de página: mantener Ziggy solo si el cliente lo necesita en la primera navegación (o servirlo en un chunk cacheado), mover catálogo/promociones no críticas a carga diferida y medir el impacto en el primer render.

### P1-3. El panel admin no tiene caché

**[VERIFICADO]** `AdminDashboardService` agrega órdenes, usuarios, stock bajo, 15 órdenes con `items`/`user`, todas las tarifas, hasta 100 cupones, 50 reglas de regalo y 250 variantes. Compite con el storefront por el mismo contenedor.

**[RECOMENDACIÓN]** Cachear bloques de solo lectura 30–60 s por dominio y paginar inventario/cupones.

### P1-4. Sobre-indexación relativa al volumen

**[VERIFICADO]** `products` 9 índices / 7 filas; `orders` 8 / 0. No afecta la latencia actual, pero añade escritura y mantenimiento. Revisar cuando el catálogo crezca; no borrar índices con `idx_scan=0` sin analizar el plan real.

### P1-5. La cola sigue muerta y el drenado vive en HTTP

**[VERIFICADO]** `QUEUE_CONNECTION=database`, `QUEUE_WORKER_ENABLED=false`, sin cron; no hay `dispatch(`/`ShouldQueue` en `app/`; `QueueDrainController` ejecuta `queue:work --stop-when-empty --max-time=20` dentro de una petición.

**[RECOMENDACIÓN]** Eliminar cola y endpoint, o activar worker/cron. No dejar el estado intermedio.

### P1-6. `healthz` escribe en la base

**[VERIFICADO]** `HealthController` hace `INSERT ... ON CONFLICT` en `health_check` (13 llamadas, media 4,59 ms, máx 58,1 ms). Si la plataforma o un monitor lo consulta con frecuencia, genera escrituras y WAL innecesarios.

**[RECOMENDACIÓN]** Cachear el resultado 10–30 s o usar un `SELECT 1` sin escritura para el chequeo de vida.

### P1-7. Tabla `sessions` residual

**[VERIFICADO]** `SESSION_DRIVER=cookie`, pero la tabla `sessions` existe con 1 fila. No se usa en el camino actual; conviene documentarlo o eliminarla si no hay plan de volver a `database`.

---

## 5. Hallazgos P2

| # | Hallazgo | Evidencia | Acción |
|---|---|---|---|
| P2-1 | `public/favicon.ico` vacío (0 bytes) | `ls -l public/favicon.ico` | Reemplazar; Nginx ya lo cachea 7 días |
| P2-2 | `sitemap.xml` no existe | `curl /sitemap.xml` → 404 | Generar y referenciar en `robots.txt` |
| P2-3 | 404 renderiza HTML completo | `/noexiste-xyz` → página de error | 404 estática para rutas no-App |
| P2-4 | `trusted_proxies` incluye rangos privados | `config/app.php` | Revisar spoofing de `X-Forwarded-For` para límites por IP |
| P2-5 | Búsqueda `ilike '%term%'` con 4 ramas OR | `CatalogRepository.php` | Aceptable con 7 productos; migrar a `tsvector` a ~5.000 |
| P2-6 | `config:cache` en cada arranque | `docker/entrypoint.sh:26` | Aceptable; medir dentro del cold start |
| P2-7 | Sin Larastan; 16 archivos de test | `composer.json`, `tests/` | Añadir Larastan nivel 5 y tests de checkout |
| P2-8 | `catch_workers_output=yes` + `access.log=/dev/null` | `docker/zz-vercel.conf` | Correcto para stderr, pero sin `slowlog` no hay diagnóstico |
| P2-9 | Runtime logs Hobby 1 h | API Vercel | Para incidentes, exportar logs a un colector externo |

---

## 6. Estructura del backend y de los módulos

### 6.1 Mapa real

```
app/
├── Domains/                     4.700+ líneas, 68 archivos
│   ├── Cart/          6 arch.     632 líneas
│   ├── Catalog/      13 arch.     830 líneas
│   ├── Identity/      7 arch.     413 líneas
│   ├── Inventory/     3 arch.     199 líneas
│   ├── Orders/        8 arch.     911 líneas
│   ├── Payments/      4 arch.     170 líneas
│   ├── Promotions/   12 arch.     752 líneas
│   ├── Shared/       10 arch.     530 líneas
│   └── Shipping/      5 arch.     270 líneas
├── Http/Controllers/  24 controladores
│   ├── Storefront/  Admin/  Checkout/  Internal/  Auth/  Settings/
├── Http/Middleware/   EnsureAdmin, HandleInertiaRequests, RequestContext, SecurityHeaders, OptionalStorefrontSession
├── Http/Support/      StorefrontInertiaContext, StorefrontStateCookies
└── Providers/         AppServiceProvider, TypeScriptTransformer
```

**Fortalezas [VERIFICADO]:**

- Separación real por dominio: `Route → Controller → Service/Action → Repository/Model`, con DTOs (`spatie/laravel-data`) y FormRequest.
- Controladores delgados; el checkout usa transacción, bloqueo de fila e idempotencia.
- `CatalogRepository` precarga `brand`, `category` y `variants`; `preventLazyLoading()` activo. **No hay N+1 en catálogo.**
- Caché por épocas de dominio (`StorefrontCache.php:25-34`), invalidación de inventario ya incluye promociones.
- CI presente (`tests.yml`, `lint.yml`, `staging.yml`), Pint configurado.

### 6.2 Deuda estructural

| Problema | Evidencia | Consecuencia |
|---|---|---|
| Un contenedor para Nginx + FPM + SSR | `docker/entrypoint.sh:37-56` | CPU compartida; una ráfaga afecta a los tres procesos |
| Utilidad estática global como caché | `StorefrontCache` (336 líneas), usada por 5 dominios | Difícil de testear/sustituir |
| Servicios grandes | `CartService` 415, `PromotionEngineService` 331, `PlaceOrderAction` 303 | Responsabilidades mezcladas |
| Configuración residual | `sessions`, `jobs`, `QueueDrainController` | Subsistemas muertos que confunden |
| `AppServiceProvider` con muchas responsabilidades | `AppServiceProvider.php:33-50` | Proxies, lazy loading, slow query, HTTPS, patrones y 8 limitadores en un `boot()` |
| Convención mixta de carpetas | `app/Domains/*`, `app/Http/Controllers/*`, `app/Models/User.php` | Inconsistencia para nuevos desarrolladores |

### 6.3 Evaluación global

La arquitectura de código **no está mal**: dominios delimitados, DTOs, transacciones, índices, caché por épocas, CI y tests. El problema es de **entrega y dimensionamiento**: un único contenedor, un pool de 10 workers con un timeout de 30 s y un borde con TTL corto. Refactorizar `CartService` no mejora la latencia; estabilizar FPM y ampliar la caché de borde sí.

---

## 7. Plan de remediación priorizado

### Fase 0 — Estabilizar el origen (hoy, 2–4 h)

1. Quitar `fastcgi_keep_conn on` en `docker/nginx.conf.template:131`.
2. Bajar `request_terminate_timeout` a 10–15 s y alinear `fastcgi_read_timeout` (`docker/zz-vercel.conf:13`, `docker/nginx.conf.template:139`).
3. Añadir `pm.status_path` y `slowlog` con `request_slowlog_timeout=5s`.
4. Medir RSS por worker y ajustar `pm.max_children` (8–10) o pasar a `pm=static` con 6–8.
5. Revisar `APP_SLOW_REQUEST_MS=400` y `DB_SLOW_QUERY_MS=80`.

**Verificación:** repetir la prueba de 500 peticiones/30 s y confirmar **0** eventos `execution timed out`; vigilar `pm.status_path` durante la prueba.

### Fase 1 — Ampliar la caché de borde (1–2 días)

1. Subir `s-maxage` a 300–600 s en catálogo/producto/home.
2. Invalidación por tag/path al cambiar catálogo, stock o promociones.
3. Canonicalizar/ignorar query params de marketing en la clave.
4. Mantener stateful fuera de caché y resolver carrito en cliente/endpoint.

**Verificación:** segunda petición con `x-vercel-cache: HIT` y `age > 0`; TTFB p90 < 400 ms con 16 concurrentes; reducción de `MISS` a < 20 % del tráfico.

### Fase 2 — Costo por request (3–5 días)

1. Redis/Upstash para L2 y limitadores; APCu solo L1.
2. Reducir `data-page` de 37 KB.
3. Cachear el dashboard admin.
4. Resolver la cola (eliminar o worker/cron).
5. Cachear `healthz` o quitar la escritura.
6. Limpiar `sessions` residual.

**Verificación:** < 8 queries por request de home; `data-page` < 25 KB; 429 solo bajo abuso real.

### Fase 3 — Estructura (1–2 semanas, opcional)

1. Extraer props compartidas a `StorefrontContext` (ya iniciado).
2. Descomponer `CartService`.
3. `User` → `Domains/Identity/Models`.
4. Larastan nivel 5 + tests de integración de checkout.
5. Búsqueda full-text a ~5.000 productos.

---

## 8. Métricas objetivo

| Métrica | Medido hoy | Objetivo |
|---|---|---|
| TTFB home `HIT` (16 hilos) | p50 207 ms / p90 367 ms | p90 < 300 ms |
| TTFB home `MISS` (8 hilos) | p50 290 ms / p99 2.203 ms | p99 < 1.000 ms |
| p90 con 16 concurrentes | 367 ms (`HIT`) / 853 ms (`MISS`) | < 400 ms en ambos |
| Workers FPM terminados por ráfaga | 5–12 | 0 |
| Peticiones al origen por visita anónima | ~1 cada 60 s por URL | 1 cada 300–600 s |
| HTML home (gzip) | 17,2 KB | < 15 KB |
| `data-page` | 37 KB | < 25 KB |
| Consultas de aplicación | < 5 ms media | mantener |
| Cobertura de trazas | 0 % | 10–20 % con Sentry |

---

## 9. Preguntas abiertas

1. ¿Los workers de FPM se bloquean por `fastcgi_keep_conn` o por congelación del contenedor? Se resuelve con `pm.status_path` + prueba A/B de `keep_conn`.
2. ¿Cuál es la memoria y vCPU reales del contenedor en Vercel? Determina `pm.max_children`.
3. ¿Neon tiene suspensión por inactividad? Explicaría parte del cold start.
4. ¿El tráfico esperado justifica SSR en el camino crítico de `MISS`? Si el SEO no depende de él, desactivarlo para páginas cacheadas reduce el TTFB.
5. ¿Se acepta ampliar el TTL del borde con invalidación por tag? Es la decisión que habilita el resto del plan.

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

# Peso real del HTML
curl -sS --compressed https://vape-house-ten.vercel.app/ -o home.html
wc -c home.html && gzip -c home.html | wc -c

# Prueba de carga reproducible (solo GET, keep-alive)
python3 /tmp/opencode/load2.py

# Consultas lentas (Neon)
# select query, mean_exec_time, max_exec_time
# from pg_stat_statements order by max_exec_time desc limit 10;
```

**Nota metodológica:** la prueba se ejecutó desde una conexión residencial en Bogotá, con keep-alive por hilo y sin cookies de sesión. El cliente y el origen están separados por ~3.500 km (Bogotá–`iad1`); el TTFB incluye la RTT del borde. Las fases `hit` y `origin` se separaron deliberadamente con `?nc=` para distinguir CDN de contenedor. No se probaron escrituras, checkout ni usuarios autenticados.
