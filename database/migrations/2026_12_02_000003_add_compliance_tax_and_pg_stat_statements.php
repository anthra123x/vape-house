<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public $withinTransaction = false;

    public function up(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            try {
                DB::statement('CREATE EXTENSION IF NOT EXISTS pg_stat_statements');
            } catch (Throwable $e) {
                Log::warning('Skipping pg_stat_statements creation due to database role permissions.', [
                    'error' => $e->getMessage(),
                ]);
            }
        }

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'document_type')) {
                $table->string('document_type', 8)->default('CC')->after('phone');
            }
            if (! Schema::hasColumn('users', 'privacy_accepted_at')) {
                $table->timestamp('privacy_accepted_at')->nullable()->after('age_verified_at');
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'tax_rate_percent')) {
                $table->unsignedTinyInteger('tax_rate_percent')->default(19)->after('shipping_cop');
            }
            if (! Schema::hasColumn('orders', 'tax_cop')) {
                $table->unsignedBigInteger('tax_cop')->default(0)->after('tax_rate_percent');
            }
            if (! Schema::hasColumn('orders', 'document_type')) {
                $table->string('document_type', 8)->nullable()->after('tracking_code');
            }
            if (! Schema::hasColumn('orders', 'document_id')) {
                $table->string('document_id', 32)->nullable()->after('document_type');
            }
            if (! Schema::hasColumn('orders', 'legal_accepted_at')) {
                $table->timestamp('legal_accepted_at')->nullable()->after('age_verified_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            foreach (['tax_rate_percent', 'tax_cop', 'document_type', 'document_id', 'legal_accepted_at'] as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('users', function (Blueprint $table) {
            foreach (['document_type', 'privacy_accepted_at'] as $column) {
                if (Schema::hasColumn('users', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
