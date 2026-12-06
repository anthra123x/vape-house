<?php

namespace App\Http\Controllers\Auth;

use App\Domains\Cart\Services\CartService;
use App\Domains\Identity\Actions\RegisterUserAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterUserRequest;
use App\Http\Support\StorefrontStateCookies;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('auth/register');
    }

    public function store(
        RegisterUserRequest $request,
        CartService $cartService,
        RegisterUserAction $registerUser,
    ): RedirectResponse {
        $user = $registerUser->execute(
            $request->validated(),
            $cartService->readSessionToken($request),
        );

        Auth::login($user);
        $request->session()->regenerate();
        $cartService->syncCartCookieAfterAuth($request, $user);
        StorefrontStateCookies::markAuthenticated($request, $user);

        return to_route('dashboard');
    }
}
