<?php

namespace App\Http\Controllers\Storefront;

use App\Domains\Catalog\Services\HomePayloadService;
use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function __invoke(HomePayloadService $homePayload): Response
    {
        return Inertia::render('welcome', $homePayload->getPayload());
    }
}
