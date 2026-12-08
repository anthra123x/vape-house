<?php

namespace Tests\Feature\Admin;

use App\Domains\Catalog\Models\Brand;
use App\Domains\Catalog\Models\Category;
use App\Domains\Catalog\Models\Product;
use App\Domains\Shared\Enums\ProductType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductGalleryManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_admin_can_create_product_with_multi_face_360_gallery_and_render_on_detail(): void
    {
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $brand = Brand::query()->firstOrFail();
        $category = Category::query()->firstOrFail();

        $response = $this->actingAs($admin)->post('/admin/productos', [
            'name' => 'Vaper 360 Pro Test',
            'brand_id' => $brand->id,
            'category_id' => $category->id,
            'product_type' => ProductType::Disposable->value,
            'tagline' => 'Edición de cuatro caras',
            'description' => 'Modelo con galería de 4 ángulos para inspección completa.',
            'puffs_count' => 12000,
            'battery_mah' => 650,
            'capacity_ml' => 18.0,
            'coil_resistance' => '1.0 Ω Mesh',
            'image_path' => '/images/products/vape-disposable.webp',
            'gallery_paths' => [
                '/images/products/vape-disposable.webp',
                '/images/products/vape-pod.webp',
                'https://cdn.example.com/vaper-back.webp',
            ],
            'flavor' => 'Sandía Helada',
            'nicotine_mg' => 50,
            'price_cop' => 72000,
            'stock_quantity' => 15,
        ]);

        $response->assertRedirect();

        $product = Product::query()->where('name', 'Vaper 360 Pro Test')->firstOrFail();
        $this->assertSame([
            '/images/products/vape-disposable.webp',
            '/images/products/vape-pod.webp',
            'https://cdn.example.com/vaper-back.webp',
        ], $product->gallery_paths);

        $detail = $this->get("/productos/{$product->slug}")->assertOk();
        $this->assertSame($product->gallery_paths, $detail->inertiaProps('product.galleryPaths'));
    }

    public function test_admin_can_update_existing_product_360_faces_and_invalidate_storefront_cache(): void
    {
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $product = Product::query()->where('slug', 'elf-bar-bc10000-black-edition')->firstOrFail();

        // Warm detail cache before mutation
        $this->get("/productos/{$product->slug}")->assertOk();

        $newFaces = [
            '/images/products/vape-disposable.webp',
            '/images/products/vape-pod.webp',
            '/images/products/vape-eliquid.webp',
            '/images/products/vape-accessories.webp',
        ];

        $this->actingAs($admin)
            ->patch("/admin/productos/{$product->id}/galeria", [
                'gallery_paths' => $newFaces,
            ])
            ->assertRedirect();

        $product->refresh();
        $this->assertSame($newFaces, $product->gallery_paths);

        $freshDetail = $this->get("/productos/{$product->slug}")->assertOk();
        $this->assertSame($newFaces, $freshDetail->inertiaProps('product.galleryPaths'));
    }

    public function test_customer_and_unsafe_paths_are_rejected_for_gallery_updates(): void
    {
        $customer = User::query()->where('email', 'cliente@vaprz.co')->firstOrFail();
        $admin = User::query()->where('email', 'admin@vaprz.co')->firstOrFail();
        $product = Product::query()->where('slug', 'elf-bar-bc10000-black-edition')->firstOrFail();

        $this->actingAs($customer)
            ->patch("/admin/productos/{$product->id}/galeria", [
                'gallery_paths' => ['/images/products/vape-disposable.webp'],
            ])
            ->assertForbidden();

        $this->actingAs($admin)
            ->patch("/admin/productos/{$product->id}/galeria", [
                'gallery_paths' => ['http://insecure.example.com/evil.jpg', '//protocol-relative/x.png'],
            ])
            ->assertSessionHasErrors('gallery_paths.0');
    }
}
