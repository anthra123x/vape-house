<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::connection()->getDriverName();

        if ($driver !== 'pgsql') {
            return;
        }

        // Clean any legacy duplicate carts per user before creating partial unique index.
        DB::statement(<<<'SQL'
            DELETE FROM carts a
            USING carts b
            WHERE a.user_id IS NOT NULL
              AND a.user_id = b.user_id
              AND a.id < b.id
        SQL);

        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS carts_user_id_unique ON carts (user_id) WHERE user_id IS NOT NULL');

        // Missing foreign-key indexes
        DB::statement('CREATE INDEX IF NOT EXISTS cart_items_product_variant_id_idx ON cart_items (product_variant_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS carts_coupon_id_idx ON carts (coupon_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS gift_rules_gift_product_variant_id_idx ON gift_rules (gift_product_variant_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS orders_shipping_rate_id_idx ON orders (shipping_rate_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items (order_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON order_items (product_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS order_items_product_variant_id_idx ON order_items (product_variant_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS inventory_movements_user_id_idx ON inventory_movements (user_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS inventory_movements_order_id_idx ON inventory_movements (order_id)');
        DB::statement('CREATE INDEX IF NOT EXISTS loyalty_transactions_order_id_idx ON loyalty_transactions (order_id)');

        // Composite and partial indexes for storefront & admin hot queries
        DB::statement('CREATE INDEX IF NOT EXISTS products_active_featured_id_idx ON products (is_featured DESC, id ASC) WHERE is_active = true');
        DB::statement('CREATE INDEX IF NOT EXISTS products_active_created_at_idx ON products (created_at DESC) WHERE is_active = true');
        DB::statement('CREATE INDEX IF NOT EXISTS product_variants_active_price_idx ON product_variants (product_id, price_cop ASC) WHERE is_active = true');
        DB::statement('CREATE INDEX IF NOT EXISTS product_variants_available_stock_idx ON product_variants ((stock_quantity - reserved_quantity) ASC) WHERE is_active = true');
        DB::statement('CREATE INDEX IF NOT EXISTS orders_status_created_at_idx ON orders (status, created_at DESC)');
        DB::statement("CREATE INDEX IF NOT EXISTS orders_active_created_at_idx ON orders (created_at DESC) WHERE status <> 'cancelled'");
        DB::statement('CREATE INDEX IF NOT EXISTS coupons_active_min_order_idx ON coupons (is_active, min_order_cop ASC, id DESC)');
        DB::statement('CREATE INDEX IF NOT EXISTS gift_rules_active_min_order_idx ON gift_rules (is_active, min_order_cop ASC) WHERE is_active = true');

        // PostgreSQL trigram GIN indexes for rapid ILIKE '%term%' catalog searches
        $hasTrgm = false;
        try {
            DB::statement('CREATE EXTENSION IF NOT EXISTS pg_trgm');
            $hasTrgm = (bool) DB::selectOne("SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'");
        } catch (Throwable) {
            $hasTrgm = false;
        }

        if ($hasTrgm) {
            DB::statement('CREATE INDEX IF NOT EXISTS products_name_trgm_idx ON products USING gin (name gin_trgm_ops)');
            DB::statement('CREATE INDEX IF NOT EXISTS products_tagline_trgm_idx ON products USING gin (tagline gin_trgm_ops)');
            DB::statement('CREATE INDEX IF NOT EXISTS product_variants_flavor_trgm_idx ON product_variants USING gin (flavor gin_trgm_ops)');
            DB::statement('CREATE INDEX IF NOT EXISTS brands_name_trgm_idx ON brands USING gin (name gin_trgm_ops)');
        }
    }

    public function down(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql' || ! Schema::hasTable('products')) {
            return;
        }

        $indexes = [
            'brands_name_trgm_idx',
            'product_variants_flavor_trgm_idx',
            'products_tagline_trgm_idx',
            'products_name_trgm_idx',
            'gift_rules_active_min_order_idx',
            'coupons_active_min_order_idx',
            'orders_active_created_at_idx',
            'orders_status_created_at_idx',
            'product_variants_available_stock_idx',
            'product_variants_active_price_idx',
            'products_active_created_at_idx',
            'products_active_featured_id_idx',
            'loyalty_transactions_order_id_idx',
            'inventory_movements_order_id_idx',
            'inventory_movements_user_id_idx',
            'order_items_product_variant_id_idx',
            'order_items_product_id_idx',
            'order_items_order_id_idx',
            'orders_shipping_rate_id_idx',
            'gift_rules_gift_product_variant_id_idx',
            'carts_coupon_id_idx',
            'cart_items_product_variant_id_idx',
            'carts_user_id_unique',
        ];

        foreach ($indexes as $index) {
            DB::statement("DROP INDEX IF EXISTS {$index}");
        }
    }
};
