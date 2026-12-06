<?php

namespace App\Http\Controllers\Auth;

use App\Domains\Cart\Actions\MergeGuestCartAction;
use App\Domains\Cart\Services\CartService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Support\StorefrontStateCookies;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Response;

class AuthenticatedSessionController extends Controller
{
    public function create(Request $request): Response
    {
        return Inertia::render('auth/login', [
            'canResetPassword' => Route::has('password.request'),
            'status' => $request->session()->get('status'),
        ]);
    }

    public function store(
        LoginRequest $request,
        CartService $cartService,
        MergeGuestCartAction $mergeCart,
    ): RedirectResponse {
        $guestToken = $cartService->readSessionToken($request);

        $request->authenticate();
        $request->session()->regenerate();

        if ($request->user()) {
            $mergeCart->execute($request->user(), $guestToken);
            $cartService->syncCartCookieAfterAuth($request, $request->user());
            StorefrontStateCookies::markAuthenticated($request, $request->user());
        }

        return redirect()->intended(route('dashboard', absolute: false));
    }

    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();
        CartService::flushMemory();

        $request->session()->invalidate();
        $request->session()->regenerateToken();
        StorefrontStateCookies::clearAuthState($request);

        return redirect('/');
    }
}
