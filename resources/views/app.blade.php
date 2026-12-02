<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('store.brand_name', 'VAPRZ') }}</title>
        <meta name="description" content="Tienda de vapers, pods, desechables y sales de nicotina en Colombia. Envíos nacionales, cupones, regalos por compra y Club VAPRZ.">

        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link
            rel="preload"
            as="style"
            href="https://fonts.googleapis.com/css2?family=Anton&family=Caveat:wght@600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap"
        >
        <link
            id="vaprz-google-fonts"
            rel="stylesheet"
            href="https://fonts.googleapis.com/css2?family=Anton&family=Caveat:wght@600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap"
            media="print"
        >
        <script type="text/javascript" nonce="{{ \Illuminate\Support\Facades\Vite::cspNonce() }}">
            (function () {
                var el = document.getElementById('vaprz-google-fonts');
                if (!el) return;
                if (el.sheet) {
                    el.media = 'all';
                    return;
                }
                el.addEventListener('load', function () {
                    el.media = 'all';
                }, { once: true });
            })();
        </script>
        <noscript>
            <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Caveat:wght@600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap">
        </noscript>
        @if (($page['component'] ?? null) === 'welcome')
            <link rel="preload" as="image" href="/images/collage/hero-statue-base.webp" fetchpriority="high">
        @endif

        @routes(null, \Illuminate\Support\Facades\Vite::cspNonce())
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body class="bg-[#EAE8E0] text-[#111110] font-sans antialiased selection:bg-[#C8DF2D] selection:text-[#0D0D0C]">
        @inertia
    </body>
</html>
