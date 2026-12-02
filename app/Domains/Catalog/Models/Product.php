<?php

namespace App\Domains\Catalog\Models;

use App\Domains\Shared\Enums\ProductType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    use HasFactory;

    protected $fillable = [
        'brand_id',
        'category_id',
        'name',
        'slug',
        'tagline',
        'description',
        'product_type',
        'puffs_count',
        'battery_mah',
        'capacity_ml',
        'coil_resistance',
        'image_path',
        'gallery_paths',
        'badge_text',
        'is_featured',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'product_type' => ProductType::class,
            'puffs_count' => 'integer',
            'battery_mah' => 'integer',
            'capacity_ml' => 'float',
            'gallery_paths' => 'array',
            'is_featured' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }
}

