<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;

class AgeVerificationController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        Cookie::queue(cookie('vaprz_age_18', '1', 60 * 24 * 30, '/', null, $request->isSecure(), false, false, 'lax'));

        return back();
    }
}
