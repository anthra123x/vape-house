<?php

namespace App\Domains\Catalog\Actions;

use App\Domains\Catalog\Models\Product;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Inventory\Models\InventoryMovement;
use App\Domains\Shared\Enums\InventoryMovementType;
use App\Domains\Shared\Enums\ProductType;
use App\Domains\Shared\Support\StorefrontCache;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CreateProductWithVariantAction
{
    /**
     * @param  array<int, string>  $galleryPaths
     * @return array<int, string>
     */
    public static function normalizeGalleryPaths(string $primaryPath, array $galleryPaths = []): array
    {
        $ordered = [];
        $seen = [];

        foreach ([$primaryPath, ...$galleryPaths] as $raw) {
            $path = trim((string) $raw);
            if ($path === '' || isset($seen[$path])) {
                continue;
            }
            $seen[$path] = true;
            $ordered[] = $path;
        }

        return array_slice($ordered, 0, 24);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(array $data, User $admin): Product
    {
        return DB::transaction(function () use ($data, $admin): Product {
            $baseSlug = Str::slug((string) $data['name']);
            $slug = Product::query()->where('slug', $baseSlug)->exists()
                ? "{$baseSlug}-".Str::lower(Str::random(4))
                : $baseSlug;

            $imagePath = (string) $data['image_path'];
            $galleryPaths = self::normalizeGalleryPaths(
                $imagePath,
                is_array($data['gallery_paths'] ?? null) ? $data['gallery_paths'] : [],
            );

            $product = Product::create([
                'brand_id' => (int) $data['brand_id'],
                'category_id' => (int) $data['category_id'],
                'name' => $data['name'],
                'slug' => $slug,
                'tagline' => $data['tagline'] ?? null,
                'description' => $data['description'],
                'product_type' => ProductType::from((string) $data['product_type']),
                'puffs_count' => isset($data['puffs_count']) ? (int) $data['puffs_count'] : null,
                'battery_mah' => isset($data['battery_mah']) ? (int) $data['battery_mah'] : null,
                'capacity_ml' => isset($data['capacity_ml']) ? (float) $data['capacity_ml'] : null,
                'coil_resistance' => $data['coil_resistance'] ?? null,
                'image_path' => $imagePath,
                'gallery_paths' => $galleryPaths,
                'badge_text' => $data['badge_text'] ?? null,
                'is_featured' => (bool) ($data['is_featured'] ?? false),
                'is_active' => true,
            ]);

            $variant = ProductVariant::create([
                'product_id' => $product->id,
                'sku' => 'VPR-'.strtoupper(Str::random(6)),
                'flavor' => $data['flavor'],
                'nicotine_mg' => (int) $data['nicotine_mg'],
                'price_cop' => (int) $data['price_cop'],
                'compare_at_price_cop' => isset($data['compare_at_price_cop']) ? (int) $data['compare_at_price_cop'] : null,
                'stock_quantity' => (int) $data['stock_quantity'],
                'is_default' => true,
                'is_active' => true,
            ]);

            if ($variant->stock_quantity > 0) {
                InventoryMovement::create([
                    'product_variant_id' => $variant->id,
                    'user_id' => $admin->id,
                    'type' => InventoryMovementType::In,
                    'quantity_delta' => $variant->stock_quantity,
                    'reason' => 'Stock inicial desde panel admin',
                ]);
            }

            StorefrontCache::invalidateMany(['catalog', 'catalog_meta', 'home', 'admin']);

            return $product;
        });
    }
}
