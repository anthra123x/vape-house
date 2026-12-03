<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\VerifyAgeRequest;
use App\Http\Support\StorefrontStateCookies;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Cookie;
use Throwable;

class AgeVerificationController extends Controller
{
    public function store(VerifyAgeRequest $request): RedirectResponse
    {
        try {
            $birthDate = CarbonImmutable::parse((string) $request->validated('birth_date'))->startOfDay();
        } catch (Throwable) {
            return back()->withErrors([
                'birth_date' => 'Ingresa una fecha de nacimiento válida.',
            ]);
        }

        $minAge = (int) config('store.min_age', 18);

        if ($birthDate->year < 1900 || $birthDate->isFuture() || $birthDate->age < $minAge) {
            $request->session()->put('age_gate_blocked', true);
            $request->session()->forget(['age_verified_18', 'age_verified_birth_date']);
            Cookie::queue(Cookie::forget('vaprz_age_18'));
            StorefrontStateCookies::markAgeBlocked($request);

            return back()->withErrors([
                'birth_date' => "Acceso denegado. La venta de vapeadores y nicotina está prohibida para menores de {$minAge} años en Colombia (Ley 2354 de 2024 / SIC Res. 106801 de 2025).",
            ]);
        }

        $request->session()->forget('age_gate_blocked');
        $request->session()->put('age_verified_18', true);
        $request->session()->put('age_verified_birth_date', $birthDate->toDateString());
        StorefrontStateCookies::markAgeVerified($request);

        Cookie::queue(cookie(
            'vaprz_age_18',
            '1',
            60 * 24 * 30,
            '/',
            null,
            $request->isSecure(),
            true,
            false,
            'lax'
        ));

        return back();
    }
}
