<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class LegalController extends Controller
{
    public function terms(): Response
    {
        return Inertia::render('legal/terms');
    }

    public function privacy(): Response
    {
        return Inertia::render('legal/privacy');
    }

    public function retract(): Response
    {
        return Inertia::render('legal/retract');
    }
}
