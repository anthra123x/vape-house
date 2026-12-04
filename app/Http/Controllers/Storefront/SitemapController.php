<?php

namespace App\Http\Controllers\Storefront;

use App\Domains\Catalog\Services\CatalogService;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SitemapController extends Controller
{
    public function __invoke(Request $request, CatalogService $catalogService): Response
    {
        $baseUrl = rtrim($request->getSchemeAndHttpHost(), '/');
        $entries = $catalogService->activeSitemapEntries();

        $urls = [
            ['loc' => $baseUrl.'/', 'changefreq' => 'daily', 'priority' => '1.0'],
            ['loc' => $baseUrl.'/catalogo', 'changefreq' => 'daily', 'priority' => '0.9'],
            ['loc' => $baseUrl.'/terminos', 'changefreq' => 'monthly', 'priority' => '0.3'],
            ['loc' => $baseUrl.'/privacidad', 'changefreq' => 'monthly', 'priority' => '0.3'],
            ['loc' => $baseUrl.'/retracto', 'changefreq' => 'monthly', 'priority' => '0.3'],
        ];

        foreach ($entries['categories'] as $slug) {
            $urls[] = [
                'loc' => $baseUrl.'/catalogo?category='.urlencode($slug),
                'changefreq' => 'daily',
                'priority' => '0.8',
            ];
        }

        foreach ($entries['products'] as $product) {
            $urls[] = [
                'loc' => $baseUrl.'/productos/'.urlencode($product['slug']),
                'lastmod' => $product['lastmod'],
                'changefreq' => 'weekly',
                'priority' => '0.8',
            ];
        }

        $xmlLines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
        foreach ($urls as $item) {
            $loc = htmlspecialchars($item['loc'], ENT_XML1 | ENT_COMPAT, 'UTF-8');
            $xmlLines[] = '  <url>';
            $xmlLines[] = "    <loc>{$loc}</loc>";
            if (! empty($item['lastmod'])) {
                $lastmod = htmlspecialchars($item['lastmod'], ENT_XML1 | ENT_COMPAT, 'UTF-8');
                $xmlLines[] = "    <lastmod>{$lastmod}</lastmod>";
            }
            $xmlLines[] = "    <changefreq>{$item['changefreq']}</changefreq>";
            $xmlLines[] = "    <priority>{$item['priority']}</priority>";
            $xmlLines[] = '  </url>';
        }
        $xmlLines[] = '</urlset>';

        return response(implode("\n", $xmlLines)."\n", 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=0, s-maxage=600, stale-while-revalidate=1800',
            'Vercel-Cache-Tag' => 'storefront,storefront:sitemap',
        ]);
    }
}
