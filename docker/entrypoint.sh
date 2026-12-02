#!/bin/sh
set -eu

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

export LOG_CHANNEL="${LOG_CHANNEL:-stderr}"
export SESSION_DRIVER="${SESSION_DRIVER:-cookie}"
export CACHE_STORE="${CACHE_STORE:-database}"
export CACHE_LIMITER="${CACHE_LIMITER:-apc}"
export CACHE_STOREFRONT_L1="${CACHE_STOREFRONT_L1:-apc}"
export DATA_CACHE_STORE="${DATA_CACHE_STORE:-file}"

php /var/www/html/artisan config:cache --no-interaction
chown www-data:www-data /tmp/laravel-* /tmp/nginx_*
rm -f /tmp/php-fpm.sock

PORT_VALUE="${PORT:-80}"
sed "s/__PORT__/${PORT_VALUE}/g" /etc/nginx/nginx.conf.template > /tmp/nginx.conf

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
    STOPPING=1
    kill -TERM "$NGINX_PID" 2>/dev/null || true
    kill -TERM "$FPM_PID" 2>/dev/null || true
    wait "$NGINX_PID" 2>/dev/null || true
    wait "$FPM_PID" 2>/dev/null || true
    exit 0
}

trap cleanup INT TERM

while kill -0 "$FPM_PID" 2>/dev/null && kill -0 "$NGINX_PID" 2>/dev/null; do
    sleep 1
done

if [ "$STOPPING" -eq 1 ]; then
    exit 0
fi

cleanup
