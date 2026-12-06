<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public $withinTransaction = false;

    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'anonymized_at')) {
                $table->timestamp('anonymized_at')->nullable()->after('remember_token');
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'cancelled_at')) {
                $table->timestamp('cancelled_at')->nullable()->after('paid_at');
            }
            if (! Schema::hasColumn('orders', 'cancellation_reason')) {
                $table->string('cancellation_reason', 160)->nullable()->after('cancelled_at');
            }
        });

        Schema::table('payment_webhook_events', function (Blueprint $table) {
            if (! Schema::hasColumn('payment_webhook_events', 'provider_event_id')) {
                $table->string('provider_event_id', 120)->nullable()->after('order_number');
            }
            if (! Schema::hasColumn('payment_webhook_events', 'payload')) {
                $table->jsonb('payload')->nullable()->after('status');
            }
        });

        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement(
                "CREATE INDEX CONCURRENTLY IF NOT EXISTS orders_pending_payment_created_at_idx ON orders (created_at ASC) WHERE status = 'pending_payment'"
            );
            DB::statement(
                'CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS payment_webhook_events_provider_event_unique ON payment_webhook_events (provider, provider_event_id) WHERE provider_event_id IS NOT NULL'
            );
        }
    }

    public function down(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX CONCURRENTLY IF EXISTS payment_webhook_events_provider_event_unique');
            DB::statement('DROP INDEX CONCURRENTLY IF EXISTS orders_pending_payment_created_at_idx');
        }

        Schema::table('payment_webhook_events', function (Blueprint $table) {
            foreach (['payload', 'provider_event_id'] as $column) {
                if (Schema::hasColumn('payment_webhook_events', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            foreach (['cancellation_reason', 'cancelled_at'] as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'anonymized_at')) {
                $table->dropColumn('anonymized_at');
            }
        });
    }
};
