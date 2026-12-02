<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['idempotency_key']);
            $table->unique(['user_id', 'idempotency_key'], 'orders_user_id_idempotency_key_unique');
        });

        Schema::table('coupons', function (Blueprint $table) {
            $table->unsignedInteger('max_uses_per_user')->nullable()->after('max_uses');
        });

        DB::table('coupons')
            ->whereIn('code', ['BOGOTA15', 'VAPRZ20K'])
            ->whereNull('max_uses_per_user')
            ->update(['max_uses_per_user' => 1]);

        Schema::create('coupon_redemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('coupon_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('discount_cop')->default(0);
            $table->timestamps();

            $table->index(['coupon_id', 'user_id']);
            $table->unique(['order_id', 'coupon_id']);
        });

        Schema::create('payment_webhook_events', function (Blueprint $table) {
            $table->id();
            $table->string('provider', 40);
            $table->string('order_number', 40);
            $table->char('payload_hash', 64);
            $table->string('status', 32);
            $table->timestamp('processed_at');
            $table->timestamps();

            $table->unique(['provider', 'payload_hash']);
            $table->index('order_number');
        });

        Schema::table('carts', function (Blueprint $table) {
            $table->index(['user_id', 'updated_at'], 'carts_user_id_updated_at_idx');
        });

        // Upgrade seeded/existing raster image paths to WebP assets
        DB::table('products')->get(['id', 'image_path', 'gallery_paths'])->each(function (object $row): void {
            $updatedPath = preg_replace('/\.(jpg|jpeg|png)$/i', '.webp', (string) $row->image_path) ?? $row->image_path;
            $gallery = is_string($row->gallery_paths) ? json_decode($row->gallery_paths, true) : null;
            $updatedGallery = is_array($gallery)
                ? json_encode(array_map(
                    static fn (mixed $g): mixed => is_string($g)
                        ? (preg_replace('/\.(jpg|jpeg|png)$/i', '.webp', $g) ?? $g)
                        : $g,
                    $gallery
                ))
                : $row->gallery_paths;

            if ($updatedPath !== $row->image_path || $updatedGallery !== $row->gallery_paths) {
                DB::table('products')
                    ->where('id', $row->id)
                    ->update([
                        'image_path' => $updatedPath,
                        'gallery_paths' => $updatedGallery,
                    ]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('carts', function (Blueprint $table) {
            $table->dropIndex('carts_user_id_updated_at_idx');
        });

        Schema::dropIfExists('payment_webhook_events');
        Schema::dropIfExists('coupon_redemptions');

        Schema::table('coupons', function (Blueprint $table) {
            $table->dropColumn('max_uses_per_user');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique('orders_user_id_idempotency_key_unique');
            $table->unique(['idempotency_key']);
        });
    }
};
