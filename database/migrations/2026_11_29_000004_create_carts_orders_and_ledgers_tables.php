<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('carts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->uuid('session_token')->unique();
            $table->foreignId('coupon_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->index('user_id');
        });

        Schema::create('cart_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cart_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_variant_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('quantity');
            $table->timestamps();

            $table->unique(['cart_id', 'product_variant_id']);
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_number', 40)->unique();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('idempotency_key', 100)->unique();
            $table->string('status', 32)->default('pending_payment');
            $table->string('payment_method', 40);
            $table->string('payment_status', 32)->default('pending');
            $table->unsignedBigInteger('subtotal_cop');
            $table->unsignedBigInteger('discount_cop')->default(0);
            $table->unsignedBigInteger('shipping_cop')->default(0);
            $table->unsignedInteger('points_redeemed')->default(0);
            $table->unsignedBigInteger('points_discount_cop')->default(0);
            $table->unsignedInteger('points_earned')->default(0);
            $table->unsignedBigInteger('total_cop');
            $table->string('coupon_code', 48)->nullable();
            $table->foreignId('shipping_rate_id')->nullable()->constrained()->nullOnDelete();
            $table->string('shipping_carrier', 100);
            $table->string('shipping_zone', 120);
            $table->jsonb('shipping_address_snapshot');
            $table->string('tracking_code', 100)->nullable();
            $table->timestamp('age_verified_at');
            $table->text('notes')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'created_at']);
            $table->index('status');
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('product_variant_id')->nullable()->constrained()->nullOnDelete();
            $table->string('product_name', 160);
            $table->string('variant_label', 160);
            $table->string('sku', 80);
            $table->unsignedBigInteger('unit_price_cop');
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('line_total_cop');
            $table->boolean('is_gift')->default(false);
            $table->timestamps();
        });

        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_variant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type', 32); // in | out | reservation | release | adjustment
            $table->integer('quantity_delta');
            $table->string('reason', 255);
            $table->timestamps();

            $table->index(['product_variant_id', 'created_at']);
        });

        Schema::create('loyalty_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->integer('points_delta');
            $table->string('description', 255);
            $table->timestamps();

            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loyalty_transactions');
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('cart_items');
        Schema::dropIfExists('carts');
    }
};

