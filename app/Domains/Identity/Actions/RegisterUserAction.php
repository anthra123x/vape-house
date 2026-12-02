<?php

namespace App\Domains\Identity\Actions;

use App\Domains\Cart\Actions\MergeGuestCartAction;
use App\Domains\Shared\Enums\UserRole;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class RegisterUserAction
{
    public function __construct(
        private readonly VerifyUserAgeAction $verifyAge,
        private readonly MergeGuestCartAction $mergeCart,
    ) {}

    /**
     * @param  array{name: string, email: string, phone?: ?string, birth_date?: ?string, password: string}  $validated
     */
    public function execute(array $validated, ?string $guestCartToken): User
    {
        $user = DB::transaction(function () use ($validated, $guestCartToken): User {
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
                $this->verifyAge->execute($user, $validated['birth_date']);
            }

            $this->mergeCart->execute($user, $guestCartToken);

            return $user;
        });

        event(new Registered($user));

        return $user;
    }
}
