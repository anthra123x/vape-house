<?php

namespace Database\Seeders;

use App\Domains\Catalog\Models\Brand;
use App\Domains\Catalog\Models\Category;
use App\Domains\Catalog\Models\Product;
use App\Domains\Catalog\Models\ProductVariant;
use App\Domains\Identity\Models\UserAddress;
use App\Domains\Inventory\Models\InventoryMovement;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Promotions\Models\LoyaltyTransaction;
use App\Domains\Shared\Enums\DiscountType;
use App\Domains\Shared\Enums\InventoryMovementType;
use App\Domains\Shared\Enums\ProductType;
use App\Domains\Shared\Enums\UserRole;
use App\Domains\Shipping\Models\ShippingRate;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::query()->firstOrNew(['email' => 'admin@vaprz.co']);
        if (! $admin->exists) {
            $admin->forceFill([
                'name' => 'Admin VAPRZ',
                'password' => Hash::make('password'),
                'role' => UserRole::Admin,
                'phone' => '+57 310 555 0101',
                'document_type' => 'CC',
                'document_id' => '1010000101',
                'birth_date' => '1994-05-12',
                'age_verified_at' => now(),
                'privacy_accepted_at' => now(),
                'loyalty_points' => 500,
                'email_verified_at' => now(),
            ])->save();
        }

        $customer = User::query()->firstOrNew(['email' => 'cliente@vaprz.co']);
        if (! $customer->exists) {
            $customer->forceFill([
                'name' => 'Mateo Rojas',
                'password' => Hash::make('password'),
                'role' => UserRole::Customer,
                'phone' => '+57 320 555 0199',
                'document_type' => 'CC',
                'document_id' => '1020304050',
                'birth_date' => '1998-08-20',
                'age_verified_at' => now(),
                'privacy_accepted_at' => now(),
                'loyalty_points' => 180,
                'lifetime_spent_cop' => 180000,
                'email_verified_at' => now(),
            ])->save();
        }

        if (! $customer->addresses()->exists()) {
            UserAddress::create([
                'user_id' => $customer->id,
                'label' => 'Apto Chapinero',
                'recipient_name' => 'Mateo Rojas',
                'phone' => '3205550199',
                'department' => 'Bogotá D.C.',
                'city' => 'Bogotá',
                'address_line' => 'Cra 7 # 54-32 Apto 402',
                'neighborhood' => 'Chapinero Alto',
                'notes' => 'Dejar en portería si no respondo.',
                'is_default' => true,
            ]);
        }

        if (! $customer->loyaltyTransactions()->exists()) {
            LoyaltyTransaction::create([
                'user_id' => $customer->id,
                'points_delta' => 180,
                'description' => 'Bono de bienvenida Club VAPRZ Bogotá',
            ]);
        }

        $brands = collect([
            ['name' => 'Vaporesso', 'slug' => 'vaporesso', 'origin_country' => 'China / Global'],
            ['name' => 'Elf Bar', 'slug' => 'elf-bar', 'origin_country' => 'Global'],
            ['name' => 'OXVA', 'slug' => 'oxva', 'origin_country' => 'Global'],
            ['name' => 'Lost Mary', 'slug' => 'lost-mary', 'origin_country' => 'Global'],
            ['name' => 'Nasty Juice', 'slug' => 'nasty-juice', 'origin_country' => 'Malasia'],
        ])->mapWithKeys(fn (array $b) => [
            $b['slug'] => Brand::query()->firstOrCreate(['slug' => $b['slug']], $b + ['is_active' => true]),
        ]);

        $categories = collect([
            [
                'name' => 'Desechables',
                'slug' => 'desechables',
                'icon_key' => 'flame',
                'description' => 'Alta autonomía USB-C, mesh coil y sabores intensos listos para rodar.',
                'sort_order' => 1,
            ],
            [
                'name' => 'Pod Systems',
                'slug' => 'pod-systems',
                'icon_key' => 'cpu',
                'description' => 'Chasis metálicos recargables con flujo de aire regulable y calada limpia.',
                'sort_order' => 2,
            ],
            [
                'name' => 'Sales & E-Liquids',
                'slug' => 'sales-eliquids',
                'icon_key' => 'droplets',
                'description' => 'Sales de nicotina y líquidos premium con golpe balanceado.',
                'sort_order' => 3,
            ],
            [
                'name' => 'Accesorios & Coils',
                'slug' => 'accesorios-coils',
                'icon_key' => 'wrench',
                'description' => 'Cartuchos magnéticos, resistencias mesh originales y repuestos.',
                'sort_order' => 4,
            ],
        ])->mapWithKeys(fn (array $c) => [
            $c['slug'] => Category::query()->firstOrCreate(['slug' => $c['slug']], $c + ['is_active' => true]),
        ]);

        $catalogData = [
            [
                'slug' => 'elf-bar-bc10000-black-edition',
                'brand' => 'elf-bar',
                'category' => 'desechables',
                'name' => 'Elf Bar BC10000 Black Edition',
                'tagline' => '10.000 puffs · pantalla digital · mesh coil QUAQ',
                'description' => 'Desechable recargable por USB-C con indicador de batería y nivel de líquido. Sabor constante hasta la última calada.',
                'product_type' => ProductType::Disposable,
                'puffs_count' => 10000,
                'battery_mah' => 620,
                'capacity_ml' => 18.0,
                'coil_resistance' => '1.0 Ω QUAQ Mesh',
                'image_path' => '/images/products/vape-disposable.webp',
                'badge_text' => 'TOP DROP',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'EB10K-MNG-50', 'flavor' => 'Mango Durazno Ice', 'nicotine_mg' => 50, 'color_name' => 'Obsidiana Mate', 'color_hex' => '#141413', 'price_cop' => 68000, 'compare_at_price_cop' => 79000, 'stock' => 28, 'default' => true],
                    ['sku' => 'EB10K-UVA-50', 'flavor' => 'Uva Negra Fría', 'nicotine_mg' => 50, 'color_name' => 'Grafito', 'color_hex' => '#2C2C2A', 'price_cop' => 68000, 'compare_at_price_cop' => 79000, 'stock' => 19, 'default' => false],
                    ['sku' => 'EB10K-MNT-20', 'flavor' => 'Menta Polar', 'nicotine_mg' => 20, 'color_name' => 'Lima Ácida', 'color_hex' => '#C8DF2D', 'price_cop' => 68000, 'compare_at_price_cop' => null, 'stock' => 14, 'default' => false],
                ],
            ],
            [
                'slug' => 'oxva-xlim-pro-carbon-kit',
                'brand' => 'oxva',
                'category' => 'pod-systems',
                'name' => 'OXVA Xlim Pro Street Kit',
                'tagline' => '30W regulables · 1000mAh · carga rápida USB-C',
                'description' => 'Uno de los pod systems más precisos del mercado. Chasis en aleación de zinc, control de aire lateral y compatibilidad total con cartuchos V3 antifugas.',
                'product_type' => ProductType::PodSystem,
                'puffs_count' => null,
                'battery_mah' => 1000,
                'capacity_ml' => 2.0,
                'coil_resistance' => '0.6 Ω / 0.8 Ω',
                'image_path' => '/images/products/vape-pod.webp',
                'badge_text' => 'PRO KIT',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'OXVA-PRO-BLK', 'flavor' => 'Kit Completo (Sin líquido)', 'nicotine_mg' => 0, 'color_name' => 'Black Carbon', 'color_hex' => '#121211', 'price_cop' => 165000, 'compare_at_price_cop' => 189000, 'stock' => 16, 'default' => true],
                    ['sku' => 'OXVA-PRO-SLV', 'flavor' => 'Kit Completo (Sin líquido)', 'nicotine_mg' => 0, 'color_name' => 'Raw Titanium', 'color_hex' => '#8A8982', 'price_cop' => 165000, 'compare_at_price_cop' => 189000, 'stock' => 9, 'default' => false],
                ],
            ],
            [
                'slug' => 'nasty-salts-cushman-30ml',
                'brand' => 'nasty-juice',
                'category' => 'sales-eliquids',
                'name' => 'Nasty Salts Cush Man 30ml',
                'tagline' => 'Sales de nicotina 30ml · golpe suave · fórmula original',
                'description' => 'El clásico mango tropical malayo con toque fresco equilibrado para sistemas pod. Formulación 50VG/50PG de alta pureza.',
                'product_type' => ProductType::ELiquid,
                'puffs_count' => null,
                'battery_mah' => null,
                'capacity_ml' => 30.0,
                'coil_resistance' => 'Apto Pods 0.8–1.2 Ω',
                'image_path' => '/images/products/vape-eliquid.webp',
                'badge_text' => '30ML SALT',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'NST-MNG-35', 'flavor' => 'Mango Cush Man', 'nicotine_mg' => 35, 'color_name' => '35mg Salt', 'color_hex' => '#D4E137', 'price_cop' => 58000, 'compare_at_price_cop' => 65000, 'stock' => 24, 'default' => true],
                    ['sku' => 'NST-MNG-50', 'flavor' => 'Mango Cush Man', 'nicotine_mg' => 50, 'color_name' => '50mg Salt', 'color_hex' => '#181817', 'price_cop' => 58000, 'compare_at_price_cop' => 65000, 'stock' => 15, 'default' => false],
                    ['sku' => 'NST-BRY-35', 'flavor' => 'Frutos Rojos Trap', 'nicotine_mg' => 35, 'color_name' => '35mg Salt', 'color_hex' => '#9B2226', 'price_cop' => 58000, 'compare_at_price_cop' => null, 'stock' => 18, 'default' => false],
                ],
            ],
            [
                'slug' => 'lost-mary-mt15000-turbo',
                'brand' => 'lost-mary',
                'category' => 'desechables',
                'name' => 'Lost Mary MT15000 Turbo',
                'tagline' => '15.000 puffs · modo Smooth & Turbo dual mesh',
                'description' => 'Doble resistencia mesh activada según el modo elegido: calada sedosa de larga duración o nubes densas en modo Turbo.',
                'product_type' => ProductType::Disposable,
                'puffs_count' => 15000,
                'battery_mah' => 600,
                'capacity_ml' => 16.0,
                'coil_resistance' => 'Dual Mesh',
                'image_path' => '/images/products/vape-disposable.webp',
                'badge_text' => '15K PUFFS',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'LM15-SND-50', 'flavor' => 'Sandía Helada', 'nicotine_mg' => 50, 'color_name' => 'Matte Noir', 'color_hex' => '#111111', 'price_cop' => 84000, 'compare_at_price_cop' => 95000, 'stock' => 21, 'default' => true],
                    ['sku' => 'LM15-LIM-50', 'flavor' => 'Limón Hierbabuena', 'nicotine_mg' => 50, 'color_name' => 'Acid Lime', 'color_hex' => '#C8DF2D', 'price_cop' => 84000, 'compare_at_price_cop' => 95000, 'stock' => 17, 'default' => false],
                ],
            ],
            [
                'slug' => 'vaporesso-xros-4-mini',
                'brand' => 'vaporesso',
                'category' => 'pod-systems',
                'name' => 'Vaporesso XROS 4 Mini',
                'tagline' => 'COREX 2.0 · 1000mAh · aluminio aeroespacial',
                'description' => 'Compacto, silencioso y con tecnología COREX 2.0 para resaltar notas dulces o mentoladas sin fugas.',
                'product_type' => ProductType::PodSystem,
                'puffs_count' => null,
                'battery_mah' => 1000,
                'capacity_ml' => 3.0,
                'coil_resistance' => '0.4 Ω COREX 2.0',
                'image_path' => '/images/products/vape-pod.webp',
                'badge_text' => 'BEST SELLER',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'XROS4M-BLK', 'flavor' => 'Kit Completo (Sin líquido)', 'nicotine_mg' => 0, 'color_name' => 'Space Black', 'color_hex' => '#141414', 'price_cop' => 142000, 'compare_at_price_cop' => 160000, 'stock' => 14, 'default' => true],
                    ['sku' => 'XROS4M-ICE', 'flavor' => 'Kit Completo (Sin líquido)', 'nicotine_mg' => 0, 'color_name' => 'Ice Silver', 'color_hex' => '#B8B6AE', 'price_cop' => 142000, 'compare_at_price_cop' => null, 'stock' => 8, 'default' => false],
                ],
            ],
            [
                'slug' => 'pack-cartuchos-oxva-v3-top-fill',
                'brand' => 'oxva',
                'category' => 'accesorios-coils',
                'name' => 'Pack x3 Cartuchos OXVA V3',
                'tagline' => 'Recarga superior antifugas · 0.6 Ω / 0.8 Ω',
                'description' => 'Repuestos originales de llenado superior compatibles con toda la familia OXVA Xlim Pro, SQ Pro y Go.',
                'product_type' => ProductType::Accessory,
                'puffs_count' => null,
                'battery_mah' => null,
                'capacity_ml' => 2.0,
                'coil_resistance' => '0.6 Ω / 0.8 Ω',
                'image_path' => '/images/products/vape-accessories.webp',
                'badge_text' => 'PACK X3',
                'is_featured' => true,
                'variants' => [
                    ['sku' => 'OXVA-POD-06', 'flavor' => 'Cartucho 0.6 Ω RDL', 'nicotine_mg' => 0, 'color_name' => 'Smoked', 'color_hex' => '#262624', 'price_cop' => 45000, 'compare_at_price_cop' => null, 'stock' => 40, 'default' => true],
                    ['sku' => 'OXVA-POD-08', 'flavor' => 'Cartucho 0.8 Ω MTL', 'nicotine_mg' => 0, 'color_name' => 'Smoked', 'color_hex' => '#262624', 'price_cop' => 45000, 'compare_at_price_cop' => null, 'stock' => 35, 'default' => false],
                ],
            ],
            [
                'slug' => 'elf-bar-mini-2500-gift-edition',
                'brand' => 'elf-bar',
                'category' => 'desechables',
                'name' => 'Elf Bar Pocket 2500',
                'tagline' => '2.500 puffs · formato bolsillo · ideal regalo',
                'description' => 'Edición compacta de bolsillo pensada para llevar a cualquier parche en la ciudad.',
                'product_type' => ProductType::Disposable,
                'puffs_count' => 2500,
                'battery_mah' => 550,
                'capacity_ml' => 6.0,
                'coil_resistance' => '1.2 Ω Mesh',
                'image_path' => '/images/products/vape-disposable.webp',
                'badge_text' => 'COMPACTO',
                'is_featured' => false,
                'variants' => [
                    ['sku' => 'EB25-MNT-20', 'flavor' => 'Menta Fresca', 'nicotine_mg' => 20, 'color_name' => 'Negro', 'color_hex' => '#121211', 'price_cop' => 36000, 'compare_at_price_cop' => null, 'stock' => 50, 'default' => true],
                ],
            ],
        ];

        $variantIndex = [];
        foreach ($catalogData as $item) {
            $product = Product::query()->firstOrCreate(
                ['slug' => $item['slug']],
                [
                    'brand_id' => $brands[$item['brand']]->id,
                    'category_id' => $categories[$item['category']]->id,
                    'name' => $item['name'],
                    'tagline' => $item['tagline'],
                    'description' => $item['description'],
                    'product_type' => $item['product_type'],
                    'puffs_count' => $item['puffs_count'],
                    'battery_mah' => $item['battery_mah'],
                    'capacity_ml' => $item['capacity_ml'],
                    'coil_resistance' => $item['coil_resistance'],
                    'image_path' => $item['image_path'],
                    'gallery_paths' => [$item['image_path']],
                    'badge_text' => $item['badge_text'],
                    'is_featured' => $item['is_featured'],
                    'is_active' => true,
                ]
            );

            foreach ($item['variants'] as $v) {
                $variant = ProductVariant::query()->firstOrCreate(
                    ['sku' => $v['sku']],
                    [
                        'product_id' => $product->id,
                        'flavor' => $v['flavor'],
                        'nicotine_mg' => $v['nicotine_mg'],
                        'color_name' => $v['color_name'],
                        'color_hex' => $v['color_hex'],
                        'price_cop' => $v['price_cop'],
                        'compare_at_price_cop' => $v['compare_at_price_cop'],
                        'stock_quantity' => $v['stock'],
                        'reserved_quantity' => 0,
                        'is_default' => $v['default'],
                        'is_active' => true,
                    ]
                );

                if (! $variant->inventoryMovements()->exists()) {
                    InventoryMovement::create([
                        'product_variant_id' => $variant->id,
                        'user_id' => $admin->id,
                        'type' => InventoryMovementType::In,
                        'quantity_delta' => $v['stock'],
                        'reason' => 'Inventario inicial semilla',
                    ]);
                }

                $variantIndex[$v['sku']] = $variant;
            }
        }

        Coupon::query()->firstOrCreate(
            ['code' => 'BOGOTA15'],
            [
                'name' => '15% OFF Primer Drop',
                'description' => '15% de descuento en compras desde $80.000 COP (tope $35.000 COP). Solo cuentas registradas.',
                'discount_type' => DiscountType::Percentage,
                'discount_value' => 15,
                'min_order_cop' => 80000,
                'max_discount_cop' => 35000,
                'max_uses' => 500,
                'max_uses_per_user' => 1,
                'requires_account' => true,
                'is_active' => true,
            ]
        );

        Coupon::query()->firstOrCreate(
            ['code' => 'VAPRZ20K'],
            [
                'name' => '$20.000 COP de Regalo',
                'description' => 'Descuento directo de $20.000 COP en pedidos desde $130.000 COP.',
                'discount_type' => DiscountType::FixedCop,
                'discount_value' => 20000,
                'min_order_cop' => 130000,
                'max_discount_cop' => null,
                'max_uses' => 250,
                'max_uses_per_user' => 1,
                'requires_account' => true,
                'is_active' => true,
            ]
        );

        Coupon::query()->firstOrCreate(
            ['code' => 'ENVIOFREE'],
            [
                'name' => 'Envío Gratis Nacional',
                'description' => 'Cubre el 100% del flete en pedidos desde $95.000 COP.',
                'discount_type' => DiscountType::FreeShipping,
                'discount_value' => 100,
                'min_order_cop' => 95000,
                'max_discount_cop' => null,
                'max_uses' => null,
                'max_uses_per_user' => null,
                'requires_account' => true,
                'is_active' => true,
            ]
        );

        GiftRule::query()->firstOrCreate(
            ['name' => 'Regalo Tier 1 · Pack Cartucho'],
            [
                'description' => 'Por compras desde $150.000 COP con tu cuenta te llevas 1 cartucho original OXVA V3.',
                'min_order_cop' => 150000,
                'gift_product_variant_id' => $variantIndex['OXVA-POD-08']->id,
                'gift_label' => 'Cartucho OXVA V3 0.8 Ω GRATIS',
                'requires_account' => true,
                'is_active' => true,
            ]
        );

        GiftRule::query()->firstOrCreate(
            ['name' => 'Regalo Tier 2 · Pocket Vape 2500'],
            [
                'description' => 'Por compras desde $240.000 COP con tu cuenta incluimos un Elf Bar Pocket 2500 gratis.',
                'min_order_cop' => 240000,
                'gift_product_variant_id' => $variantIndex['EB25-MNT-20']->id,
                'gift_label' => 'Elf Bar Pocket 2500 Menta GRATIS',
                'requires_account' => true,
                'is_active' => true,
            ]
        );

        $shippingRates = [
            [
                'carrier_name' => 'Mensajería Express Bogotá',
                'zone_name' => 'Bogotá D.C. & Sabana',
                'department' => 'Bogotá D.C.',
                'city' => null,
                'base_rate_cop' => 9500,
                'free_shipping_threshold_cop' => 180000,
                'estimated_days_min' => 1,
                'estimated_days_max' => 1,
                'notes' => 'Entrega mismo día o siguiente día hábil en Bogotá.',
            ],
            [
                'carrier_name' => 'Coordinadora',
                'zone_name' => 'Principales Ciudades',
                'department' => null,
                'city' => null,
                'base_rate_cop' => 14500,
                'free_shipping_threshold_cop' => 220000,
                'estimated_days_min' => 1,
                'estimated_days_max' => 3,
                'notes' => 'Medellín, Cali, Barranquilla, Bucaramanga, Pereira.',
            ],
            [
                'carrier_name' => 'Servientrega',
                'zone_name' => 'Resto del País',
                'department' => null,
                'city' => null,
                'base_rate_cop' => 18500,
                'free_shipping_threshold_cop' => 260000,
                'estimated_days_min' => 2,
                'estimated_days_max' => 5,
                'notes' => 'Cobertura en municipios y veredas principales.',
            ],
            [
                'carrier_name' => 'Interrapidísimo Contraentrega',
                'zone_name' => 'Nacional con Recaudo',
                'department' => null,
                'city' => null,
                'base_rate_cop' => 19900,
                'free_shipping_threshold_cop' => null,
                'estimated_days_min' => 2,
                'estimated_days_max' => 4,
                'notes' => 'Tarifa fija definida por la empresa con servicio de recaudo.',
            ],
        ];

        foreach ($shippingRates as $rate) {
            ShippingRate::query()->firstOrCreate(
                ['carrier_name' => $rate['carrier_name'], 'zone_name' => $rate['zone_name']],
                $rate + ['is_active' => true]
            );
        }
    }
}
