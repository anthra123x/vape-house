<?php

namespace App\Domains\Identity\Actions;

use App\Domains\Shared\Exceptions\DomainException;
use App\Models\User;
use Carbon\CarbonImmutable;
use Throwable;

class VerifyUserAgeAction
{
    public function execute(User $user, string $birthDate): User
    {
        try {
            $parsed = CarbonImmutable::parse($birthDate)->startOfDay();
        } catch (Throwable) {
            throw new DomainException('Fecha de nacimiento inválida.', 'birth_date', 422);
        }

        if ($parsed->year < 1900 || $parsed->isFuture()) {
            throw new DomainException('Ingresa una fecha de nacimiento válida.', 'birth_date', 422);
        }

        $minAge = (int) config('store.min_age', 18);

        if ($parsed->age < $minAge) {
            throw new DomainException(
                "Debes ser mayor de {$minAge} años para comprar productos de vapeo.",
                'birth_date',
                422
            );
        }

        $user->forceFill([
            'birth_date' => $parsed->toDateString(),
            'age_verified_at' => $user->age_verified_at ?? now(),
        ])->save();

        return $user->refresh();
    }
}
