<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use App\Http\Support\StorefrontInertiaContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class StorefrontContextController extends Controller
{
    public function csrf(): Response
    {
        return response()
            ->noContent()
            ->header('Cache-Control', 'no-store, private');
    }

    public function context(Request $request, StorefrontInertiaContext $context): JsonResponse
    {
        return response()
            ->json($context->buildClientContext($request))
            ->header('Cache-Control', 'no-store, private');
    }
}
