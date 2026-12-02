<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('coupons', function (Blueprint $table) {
            $table->id();
            $table->string('code', 48)->unique();
            $table->string('name', 120);
            $table->string('description', 255)->nullable();
            $table->string('discount_type', 32); // percentage | fixed_cop | free_shipping
            $table->unsignedBigInteger('discount_value');
            $table->unsignedBigInteger('min_order_cop')->default(0);
            $table->unsignedBigInteger('max_discount_cop')->nullable();
            $table->unsignedInteger('max_uses')->nullable();
            $table->unsignedInteger('uses_count')->default(0);
            $table->boolean('requires_account')->default(true);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('gift_rules', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('description', 255)->nullable();
            $table->unsignedBigInteger('min_order_cop');
            $table->foreignId('gift_product_variant_id')->constrained('product_variants')->cascadeOnDelete();
            $table->string('gift_label', 120);
            $table->boolean('requires_account')->default(true);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('shipping_rates', function (Blueprint $table) {
            $table->id();
            $table->string('carrier_name', 100);
            $table->string('zone_name', 120);
            $table->string('department', 80)->nullable();
            $table->string('city', 80)->nullable();
            $table->unsignedBigInteger('base_rate_cop');
            $table->unsignedBigInteger('free_shipping_threshold_cop')->nullable();
            $table->unsignedSmallInteger('estimated_days_min')->default(1);
            $table->unsignedSmallInteger('estimated_days_max')->default(3);
            $table->boolean('is_active')->default(true);
            $table->string('notes', 255)->nullable();
            $table->timestamps();

            $table->index(['is_active', 'department', 'city']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipping_rates');
        Schema::dropIfExists('gift_rules');
        Schema::dropIfExists('coupons');
    }
};

