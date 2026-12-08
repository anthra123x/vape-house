<?php

namespace App\Domains\Catalog\Actions;

use App\Domains\Catalog\Models\Product;
use App\Domains\Shared\Support\StorefrontCache;
use Illuminate\Support\Facades\DB;

class UpdateProductGalleryAction
{
    /**
     * @param  array<int, string>  $galleryPaths
     */
    public function execute(Product $product, array $galleryPaths): Product
    {
        return DB::transaction(function () use ($product, $galleryPaths): Product {
            $firstPath = (string) ($galleryPaths[0] ?? $product->image_path);
            $normalized = CreateProductWithVariantAction::normalizeGalleryPaths($firstPath, $galleryPaths);

            $primaryImage = $product->image_path;
            foreach ($normalized as $candidate) {
                if (preg_match('/\.(?:jpg|jpeg|png|webp)(?:\?.*)?$/i', $candidate) === 1
                    || (str_starts_with($candidate, 'https://') && ! preg_match('/\.(?:glb|gltf)(?:\?.*)?$/i', $candidate))) {
                    $primaryImage = $candidate;
                    break;
                }
            }

            $product->update([
                'image_path' => $primaryImage,
                'gallery_paths' => $normalized,
            ]);

            StorefrontCache::invalidateMany(['catalog', 'catalog_meta', 'home', 'admin']);

            return $product;
        });
    }
}
