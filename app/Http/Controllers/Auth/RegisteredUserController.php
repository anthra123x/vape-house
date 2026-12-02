<?php

namespace App\Http\Controllers\Auth;

use App\Domains\Cart\Actions\MergeGuestCartAction;
use App\Domains\Cart\Services\CartService;
use App\Domains\Identity\Actions\VerifyUserAgeAction;
use App\Domains\Shared\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('auth/register');
    }

    public function store(
        Request $request,
        CartService $cartService,
        MergeGuestCartAction $mergeCart,
        VerifyUserAgeAction $verifyAge,
    ): RedirectResponse {
        $minBirthDate = now()->subYears((int) config('store.min_age', 18))->toDateString();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'phone' => 'nullable|string|max:32',
            'birth_date' => ['nullable', 'date', 'after:1900-01-01', "before_or_equal:{$minBirthDate}"],
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
        ], [
            'birth_date.before_or_equal' => 'Debes ser mayor de 18 años para registrarte en la tienda.',
        ]);

        $guestToken = $cartService->readSessionToken($request);

        $user = new User([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
        ]);
        $user->forceFill([
            'role' => UserRole::Customer,
        ])->save();

        if (! empty($validated['birth_date'])) {
            $verifyAge->execute($user, $validated['birth_date']);
        }

        event(new Registered($user));

        Auth::login($user);

        $mergeCart->execute($user, $guestToken);

        return to_route('dashboard');
    }
}
