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
     * @param  array{name: string, email: string, phone?: ?string, document_type?: ?string, document_id?: ?string, birth_date: string, password: string}  $validated
     */
    public function execute(array $validated, ?string $guestCartToken): User
    {
        $user = DB::transaction(function () use ($validated, $guestCartToken): User {
            $user = new User([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'document_type' => isset($validated['document_type']) ? strtoupper($validated['document_type']) : 'CC',
                'document_id' => isset($validated['document_id']) && trim((string) $validated['document_id']) !== ''
                    ? strtoupper(trim((string) $validated['document_id']))
                    : null,
                'password' => Hash::make($validated['password']),
            ]);

            $user->forceFill([
                'role' => UserRole::Customer,
                'privacy_accepted_at' => now(),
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
