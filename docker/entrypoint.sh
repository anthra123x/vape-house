#!/bin/sh
set -eu

mkdir -p \
    /tmp/laravel-cache \
    /tmp/laravel-views \
    /tmp/laravel-sessions \
    /tmp/nginx_client_body \
    /tmp/nginx_proxy \
    /tmp/nginx_fastcgi \
    /tmp/nginx_uwsgi \
    /tmp/nginx_scgi

if [ -d /var/www/html/bootstrap/cache ]; then
    cp -f /var/www/html/bootstrap/cache/*.php /tmp/laravel-cache/ 2>/dev/null || true
fi

export APP_PACKAGES_CACHE="/tmp/laravel-cache/packages.php"
export APP_SERVICES_CACHE="/tmp/laravel-cache/services.php"
export APP_CONFIG_CACHE="/tmp/laravel-cache/config.php"
export APP_ROUTES_CACHE="/tmp/laravel-cache/routes-v7.php"
export APP_EVENTS_CACHE="/tmp/laravel-cache/events.php"
export VIEW_COMPILED_PATH="/tmp/laravel-views"

# Default stateless-friendly production drivers when running ephemeral container functions
export LOG_CHANNEL="${LOG_CHANNEL:-stderr}"
export SESSION_DRIVER="${SESSION_DRIVER:-database}"
export CACHE_STORE="${CACHE_STORE:-database}"

php /var/www/html/artisan package:discover --ansi --no-interaction >/dev/null 2>&1 || true
php /var/www/html/artisan config:cache --no-interaction
php /var/www/html/artisan route:cache --no-interaction
php /var/www/html/artisan view:cache --no-interaction
chown -R www-data:www-data /tmp/laravel-* /tmp/nginx_*

PORT_VALUE="${PORT:-80}"
sed "s/__PORT__/${PORT_VALUE}/g" /etc/nginx/nginx.conf.template > /tmp/nginx.conf

php-fpm -F &
FPM_PID=$!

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
