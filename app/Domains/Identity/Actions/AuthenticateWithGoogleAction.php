<?php

namespace App\Domains\Identity\Actions;

use App\Domains\Cart\Actions\MergeGuestCartAction;
use App\Domains\Shared\Enums\UserRole;
use App\Domains\Shared\Exceptions\DomainException;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Registers or signs in a storefront user authenticated via Google OAuth.
 */
class AuthenticateWithGoogleAction
{
    public function __construct(
        private readonly MergeGuestCartAction $mergeCart,
    ) {}

    public function execute(
        string $googleId,
        string $email,
        string $name,
        bool $emailVerified,
        ?string $avatarUrl,
        ?string $guestCartToken,
    ): User {
        $normalizedId = trim($googleId);
        $normalizedEmail = Str::lower(trim($email));

        if ($normalizedId === '' || $normalizedEmail === '') {
            throw new DomainException('Google no devolvió una cuenta válida.', 'google', 422);
        }

        $created = false;

        $user = DB::transaction(function () use (
            $normalizedId,
            $normalizedEmail,
            $name,
            $emailVerified,
            $avatarUrl,
            $guestCartToken,
            &$created,
        ): User {
            $existingByGoogle = User::query()->where('google_id', $normalizedId)->first();

            if ($existingByGoogle) {
                if ($existingByGoogle->isAnonymized()) {
                    throw new DomainException('Esta cuenta fue eliminada y no puede iniciar sesión.', 'google', 422);
                }

                $updates = [];

                if ($avatarUrl && $existingByGoogle->avatar_url !== $avatarUrl) {
                    $updates['avatar_url'] = $avatarUrl;
                }

                if ($emailVerified && $existingByGoogle->email_verified_at === null) {
                    $updates['email_verified_at'] = now();
                }

                if ($updates !== []) {
                    $existingByGoogle->forceFill($updates)->save();
                }

                $this->mergeCart->execute($existingByGoogle, $guestCartToken);

                return $existingByGoogle;
            }

            if (! $emailVerified) {
                throw new DomainException(
                    'Tu correo de Google no está verificado. Inicia sesión con correo y contraseña.',
                    'google',
                    422,
                );
            }

            $existingByEmail = User::query()
                ->whereRaw('LOWER(email) = ?', [$normalizedEmail])
                ->first();

            if ($existingByEmail) {
                if ($existingByEmail->isAnonymized()) {
                    throw new DomainException('Esta cuenta fue eliminada y no puede iniciar sesión.', 'google', 422);
                }

                if ($existingByEmail->google_id !== null && $existingByEmail->google_id !== $normalizedId) {
                    throw new DomainException(
                        'Este correo ya está vinculado a otra cuenta de Google.',
                        'google',
                        422,
                    );
                }

                $existingByEmail->forceFill([
                    'google_id' => $normalizedId,
                    'avatar_url' => $avatarUrl ?? $existingByEmail->avatar_url,
                    'email_verified_at' => $existingByEmail->email_verified_at ?? now(),
                ])->save();

                $this->mergeCart->execute($existingByEmail, $guestCartToken);

                return $existingByEmail;
            }

            $user = new User([
                'name' => Str::limit(trim($name) ?: 'Cliente VAPRZ', 120, ''),
                'email' => $normalizedEmail,
                'password' => null,
            ]);

            $user->forceFill([
                'role' => UserRole::Customer,
                'google_id' => $normalizedId,
                'avatar_url' => $avatarUrl,
                'email_verified_at' => now(),
            ])->save();

            $created = true;
            $this->mergeCart->execute($user, $guestCartToken);

            return $user;
        });

        if ($created) {
            event(new Registered($user));
        }

        return $user;
    }
}
