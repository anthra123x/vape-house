<?php

namespace App\Domains\Identity\Services;

use App\Domains\Identity\DTOs\UpsertAddressData;
use App\Domains\Identity\DTOs\UserAddressData;
use App\Domains\Identity\Models\UserAddress;
use App\Domains\Shared\Exceptions\DomainException;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class AddressBookService
{
    /**
     * @return Collection<int, UserAddressData>
     */
    public function listForUser(User $user): Collection
    {
        return $user->addresses()
            ->orderByDesc('is_default')
            ->orderByDesc('id')
            ->get()
            ->map(fn (UserAddress $address) => UserAddressData::fromModel($address));
    }

    private const MAX_ADDRESSES_PER_USER = 20;

    public function create(User $user, UpsertAddressData $input): UserAddressData
    {
        return DB::transaction(function () use ($user, $input): UserAddressData {
            User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if ($user->addresses()->count() >= self::MAX_ADDRESSES_PER_USER) {
                throw new DomainException(
                    'Alcanzaste el límite máximo de '.self::MAX_ADDRESSES_PER_USER.' direcciones guardadas.',
                    'address_line',
                    422
                );
            }

            $hasAny = $user->addresses()->exists();
            $makeDefault = $input->isDefault || ! $hasAny;

            if ($makeDefault) {
                $user->addresses()->update(['is_default' => false]);
            }

            $address = $user->addresses()->create([
                'label' => $input->label,
                'recipient_name' => $input->recipientName,
                'phone' => $input->phone,
                'department' => $input->department,
                'city' => $input->city,
                'address_line' => $input->addressLine,
                'neighborhood' => $input->neighborhood,
                'notes' => $input->notes,
                'is_default' => $makeDefault,
            ]);

            return UserAddressData::fromModel($address);
        });
    }

    public function setDefault(User $user, UserAddress $address): void
    {
        abort_unless($address->user_id === $user->id, 403);

        DB::transaction(function () use ($user, $address): void {
            $user->addresses()->update(['is_default' => false]);
            $address->update(['is_default' => true]);
        });
    }

    public function delete(User $user, UserAddress $address): void
    {
        abort_unless($address->user_id === $user->id, 403);

        DB::transaction(function () use ($user, $address): void {
            $wasDefault = $address->is_default;
            $address->delete();

            if ($wasDefault) {
                $fallback = $user->addresses()->latest('id')->first();
                $fallback?->update(['is_default' => true]);
            }
        });
    }
}
