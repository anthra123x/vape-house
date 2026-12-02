<?php

return [
    'brand_name' => env('STORE_BRAND_NAME', 'VAPRZ'),
    'brand_tagline' => env('STORE_BRAND_TAGLINE', 'bogotá · vape store'),
    'currency' => env('STORE_CURRENCY', 'COP'),
    'min_age' => (int) env('STORE_MIN_AGE', 18),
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
];
