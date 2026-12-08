<?php

return [
    'brand_name' => env('STORE_BRAND_NAME', 'VAPRZ'),
    'brand_tagline' => env('STORE_BRAND_TAGLINE', 'bogotá · tienda de vapers'),
    'currency' => env('STORE_CURRENCY', 'COP'),
    'min_age' => (int) env('STORE_MIN_AGE', 18),
    'promotions_enabled' => filter_var(env('STORE_PROMOTIONS_ENABLED', true), FILTER_VALIDATE_BOOLEAN),
    'legal' => [
        'business_name' => env('STORE_LEGAL_NAME', 'VAPRZ Colombia S.A.S. (En formalización)'),
        'nit' => env('STORE_NIT', 'En trámite / Pendiente de publicación'),
        'address' => env('STORE_LEGAL_ADDRESS', 'Bogotá D.C., Chapinero · Colombia'),
        'email' => env('STORE_LEGAL_EMAIL', 'hola@vaprz.co'),
        'iva_rate' => max(0, min(50, (int) env('STORE_IVA_RATE', 19))),
    ],
    'loyalty' => [
        // 1 punto por cada $1.000 COP comprados; cada punto equivale a $50 COP al redimir.
        'cop_per_point' => (int) env('STORE_LOYALTY_COP_PER_POINT', 1000),
        'point_value_cop' => (int) env('STORE_LOYALTY_POINT_VALUE_COP', 50),
    ],
    'whatsapp' => [
        'number' => preg_replace('/\D+/', '', (string) env('STORE_WHATSAPP_NUMBER', '')) ?: '',
        'display' => env('STORE_WHATSAPP_DISPLAY', ''),
        'default_message' => env('STORE_WHATSAPP_MESSAGE', 'Hola VAPRZ, quiero asesoría sobre vapers, sabores y envíos.'),
    ],
    'edge_cache' => [
        'ttl_seconds' => max(0, (int) env('STORE_EDGE_CACHE_SECONDS', 300)),
        'swr_seconds' => max(0, (int) env('STORE_EDGE_SWR_SECONDS', 900)),
        'legal_ttl_seconds' => max(0, (int) env('STORE_EDGE_LEGAL_CACHE_SECONDS', 3600)),
        'legal_swr_seconds' => max(0, (int) env('STORE_EDGE_LEGAL_SWR_SECONDS', 86400)),
    ],
    'rate_limits' => [
        'storefront_read' => max(60, (int) env('RATE_LIMIT_STOREFRONT_READ', 600)),
        'storefront_search' => max(20, (int) env('RATE_LIMIT_STOREFRONT_SEARCH', 60)),
    ],
    'orders' => [
        'pending_expiration_minutes' => max(5, (int) env('ORDER_PENDING_EXPIRATION_MINUTES', 60)),
    ],
];
