<?php

namespace App\Http\Controllers\Settings;

use App\Domains\Cart\Models\Cart;
use App\Domains\Cart\Services\CartService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Http\Support\StorefrontStateCookies;
use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * Update the user's profile settings.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill($request->validated());

        if ($request->user()->isDirty('email')) {
            $request->user()->email_verified_at = null;
            $request->user()->google_id = null;
            $request->user()->avatar_url = null;
        }

        $request->user()->save();

        return to_route('profile.edit');
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        if ($request->user()->password !== null) {
            $request->validate([
                'password' => ['required', 'current_password'],
            ]);
        } else {
            $request->validate([
                'confirm_phrase' => ['required', 'in:ELIMINAR'],
            ]);
        }

        $user = $request->user();

        DB::transaction(function () use ($user): void {
            /** @var User $lockedUser */
            $lockedUser = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            $lockedUser->addresses()->delete();
            Cart::query()->where('user_id', $lockedUser->id)->delete();

            if (! $lockedUser->orders()->exists()) {
                $lockedUser->delete();

                return;
            }

            // Preserve accounting order rows while scrubbing all user PII and disabling auth access.
            $lockedUser->forceFill([
                'name' => 'Cuenta eliminada #'.$lockedUser->id,
                'email' => 'deleted+'.$lockedUser->id.'.'.Str::lower(Str::random(10)).'@anon.vaprz.invalid',
                'password' => null,
                'phone' => null,
                'document_type' => 'CC',
                'document_id' => null,
                'birth_date' => null,
                'age_verified_at' => null,
                'email_verified_at' => null,
                'privacy_accepted_at' => null,
                'google_id' => null,
                'avatar_url' => null,
                'remember_token' => null,
                'anonymized_at' => now(),
            ])->save();
        });

        Auth::logout();
        CartService::flushMemory();

        $request->session()->invalidate();
        $request->session()->regenerateToken();
        StorefrontStateCookies::clearAuthState($request);

        return redirect('/');
    }
}
