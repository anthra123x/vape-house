#!/usr/bin/env bash
set -euo pipefail

mkdir -p \
    /tmp/laravel-cache \
    /tmp/laravel-sessions \
    /tmp/nginx_client_body \
    /tmp/nginx_proxy \
    /tmp/nginx_fastcgi \
    /tmp/nginx_uwsgi \
    /tmp/nginx_scgi

# Only runtime-env-dependent config needs caching at container boot;
# packages, services, routes, views, and DTO structures are pre-baked during image build.
export APP_CONFIG_CACHE="/tmp/laravel-cache/config.php"

export LOG_CHANNEL="${LOG_CHANNEL:-stderr_json}"
export SESSION_DRIVER="${SESSION_DRIVER:-cookie}"
export CACHE_STORE="${CACHE_STORE:-database}"
export CACHE_LIMITER="${CACHE_LIMITER:-apc}"
export CACHE_STOREFRONT_L1="${CACHE_STOREFRONT_L1:-apc}"
export DATA_CACHE_STORE="${DATA_CACHE_STORE:-file}"
export INERTIA_SSR_ENABLED="${INERTIA_SSR_ENABLED:-true}"
export QUEUE_WORKER_ENABLED="${QUEUE_WORKER_ENABLED:-false}"

php /var/www/html/artisan config:cache --no-interaction
chown www-data:www-data /tmp/laravel-* /tmp/nginx_*
rm -f /tmp/php-fpm.sock

PORT_VALUE="${PORT:-80}"
sed "s/__PORT__/${PORT_VALUE}/g" /etc/nginx/nginx.conf.template > /tmp/nginx.conf
nginx -t -c /tmp/nginx.conf

SSR_PID=""
WORKER_PID=""

if [ "${INERTIA_SSR_ENABLED}" = "true" ] && [ -f /var/www/html/bootstrap/ssr/ssr.js ] && command -v node >/dev/null 2>&1; then
    node /var/www/html/bootstrap/ssr/ssr.js &
    SSR_PID=$!
fi

if [ "${QUEUE_WORKER_ENABLED}" = "true" ]; then
    php /var/www/html/artisan queue:work --sleep=3 --tries=3 --max-time=3600 &
    WORKER_PID=$!
fi

php-fpm -F &
FPM_PID=$!

i=0
while [ ! -S /tmp/php-fpm.sock ] && [ "$i" -lt 40 ]; do
    sleep 0.05
    i=$((i + 1))
done

nginx -c /tmp/nginx.conf -g "daemon off;" &
NGINX_PID=$!

STOPPING=0

cleanup() {
    local code="${1:-0}"
    STOPPING=1
    for pid in "${NGINX_PID:-}" "${FPM_PID:-}" "${SSR_PID:-}" "${WORKER_PID:-}"; do
        if [ -n "$pid" ]; then
            kill -TERM "$pid" 2>/dev/null || true
        fi
    done
    for pid in "${NGINX_PID:-}" "${FPM_PID:-}" "${SSR_PID:-}" "${WORKER_PID:-}"; do
        if [ -n "$pid" ]; then
            wait "$pid" 2>/dev/null || true
        fi
    done
    exit "$code"
}

trap 'cleanup 0' INT TERM

SSR_RESTARTS=0
MAX_SSR_RESTARTS=3

while kill -0 "$FPM_PID" 2>/dev/null && kill -0 "$NGINX_PID" 2>/dev/null; do
    if [ -n "${SSR_PID:-}" ] && ! kill -0 "$SSR_PID" 2>/dev/null; then
        if [ "$STOPPING" -eq 0 ] && [ "${INERTIA_SSR_ENABLED}" = "true" ] && [ "$SSR_RESTARTS" -lt "$MAX_SSR_RESTARTS" ]; then
            SSR_RESTARTS=$((SSR_RESTARTS + 1))
            echo "[entrypoint] SSR process (pid=$SSR_PID) exited unexpectedly; restarting ($SSR_RESTARTS/$MAX_SSR_RESTARTS)" >&2
            node /var/www/html/bootstrap/ssr/ssr.js &
            SSR_PID=$!
        else
            echo "[entrypoint] SSR process exited permanently; shutting down" >&2
            cleanup 1
        fi
    fi
    sleep 1
done

if [ "$STOPPING" -eq 1 ]; then
    exit 0
fi

cleanup 1
