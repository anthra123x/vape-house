<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('store.brand_name', 'VAPRZ') }}</title>
        <meta name="description" content="Tienda de vapers, pods, desechables y sales de nicotina en Colombia. Envíos nacionales, cupones, regalos por compra y Club VAPRZ.">

        <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2">
        <link rel="icon" href="/favicon.ico?v=2" sizes="any">

        <link rel="preload" as="font" type="font/woff2" href="/fonts/space-grotesk-latin.woff2" crossorigin>
        <link rel="preload" as="font" type="font/woff2" href="/fonts/anton-latin.woff2" crossorigin>
        <link rel="preload" as="image" href="/images/textures/plaster-wall.webp">

        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @inertiaHead
        @if (($page['component'] ?? null) === 'welcome' && empty($__inertiaSsrResponse?->body))
            <link rel="preload" as="image" href="/images/collage/hero-statue-base.webp" fetchpriority="high">
        @endif
    </head>
    <body class="bg-[#E6E3DA] text-[#111110] font-sans antialiased selection:bg-[#C8DF2D] selection:text-[#0D0D0C]">
        @inertia
    </body>
</html>
