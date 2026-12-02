<?php

namespace App\Http\Controllers\Storefront;

use App\Domains\Catalog\DTOs\CatalogFilterData;
use App\Domains\Catalog\Services\CatalogService;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CatalogController extends Controller
{
    public function index(Request $request, CatalogService $catalogService): Response
    {
        $filter = CatalogFilterData::fromRequest($request);
        $page = max(1, min(10000, $request->integer('page', 1)));

        $catalog = $catalogService->listCatalog($filter, perPage: 12, page: $page);

        return Inertia::render('storefront/catalog', [
            'items' => $catalog['items'],
            'pagination' => $catalog['pagination'],
            'filters' => $filter,
            'categories' => $catalogService->categories(),
            'brands' => $catalogService->brands(),
        ]);
    }

    public function show(string $slug, CatalogService $catalogService): Response
    {
        $detail = $catalogService->getProductDetail($slug);

        return Inertia::render('storefront/product', [
            'product' => $detail['product'],
            'related' => $detail['related'],
        ]);
    }
}
