<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('store.brand_name', 'VAPRZ') }}</title>
        <meta name="description" content="Tienda de vapers, pods, desechables y sales de nicotina en Colombia. Envíos nacionales, cupones, regalos por compra y Club VAPRZ.">

        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Anton&family=Caveat:wght@600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
        <link rel="preload" as="image" href="/images/collage/hero-statue-base.webp" fetchpriority="high">

        @routes(null, \Illuminate\Support\Facades\Vite::cspNonce())
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body class="bg-[#EAE8E0] text-[#111110] font-sans antialiased selection:bg-[#C8DF2D] selection:text-[#0D0D0C]">
        @inertia
    </body>
</html>
