<?php

namespace App\Http\Requests\Admin;

use App\Domains\Shared\Enums\ProductType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProductRequest extends FormRequest
{
    public const IMAGE_PATH_REGEX = '/^(?:\/(?!\/)(?!.*\.\.)[a-zA-Z0-9_\-\/]+\.(?:jpg|jpeg|png|webp)|https:\/\/[^\s]+)$/';

    public const GALLERY_PATH_REGEX = '/^(?:\/(?!\/)(?!.*\.\.)[a-zA-Z0-9_\-\/]+\.(?:jpg|jpeg|png|webp|glb|gltf)|https:\/\/[^\s]+)$/';

    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:160'],
            'brand_id' => ['required', 'integer', 'exists:brands,id'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'product_type' => ['required', Rule::enum(ProductType::class)],
            'tagline' => ['nullable', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:5000'],
            'puffs_count' => ['nullable', 'integer', 'min:1', 'max:200000'],
            'battery_mah' => ['nullable', 'integer', 'min:1', 'max:50000'],
            'capacity_ml' => ['nullable', 'numeric', 'min:0.1', 'max:1000'],
            'coil_resistance' => ['nullable', 'string', 'max:32'],
            'image_path' => ['required', 'string', 'max:255', 'regex:'.self::IMAGE_PATH_REGEX],
            'gallery_paths' => ['nullable', 'array', 'max:24'],
            'gallery_paths.*' => ['required', 'string', 'max:255', 'regex:'.self::GALLERY_PATH_REGEX],
            'badge_text' => ['nullable', 'string', 'max:48'],
            'is_featured' => ['nullable', 'boolean'],
            'flavor' => ['required', 'string', 'max:120'],
            'nicotine_mg' => ['required', 'integer', 'min:0', 'max:100'],
            'price_cop' => ['required', 'integer', 'min:1000', 'max:50000000'],
            'compare_at_price_cop' => ['nullable', 'integer', 'min:1000', 'max:50000000'],
            'stock_quantity' => ['required', 'integer', 'min:0', 'max:100000'],
        ];
    }
}
