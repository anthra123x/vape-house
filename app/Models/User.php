<?php

namespace App\Models;

use App\Domains\Identity\Models\UserAddress;
use App\Domains\Orders\Models\Order;
use App\Domains\Promotions\Models\LoyaltyTransaction;
use App\Domains\Shared\Enums\UserRole;
use Carbon\CarbonInterface;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property string|null $password
 * @property UserRole|null $role
 * @property string|null $phone
 * @property string|null $document_type
 * @property string|null $document_id
 * @property int|null $loyalty_points
 * @property int|null $lifetime_spent_cop
 * @property CarbonInterface|null $birth_date
 * @property CarbonInterface|null $age_verified_at
 * @property CarbonInterface|null $email_verified_at
 * @property CarbonInterface|null $privacy_accepted_at
 * @property CarbonInterface|null $anonymized_at
 */
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'phone',
        'document_type',
        'document_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'birth_date' => 'date',
            'age_verified_at' => 'datetime',
            'privacy_accepted_at' => 'datetime',
            'anonymized_at' => 'datetime',
            'loyalty_points' => 'integer',
            'lifetime_spent_cop' => 'integer',
        ];
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(UserAddress::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function loyaltyTransactions(): HasMany
    {
        return $this->hasMany(LoyaltyTransaction::class);
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    public function isAgeVerified(): bool
    {
        return $this->age_verified_at !== null;
    }

    public function isAnonymized(): bool
    {
        return $this->anonymized_at !== null;
    }
}
