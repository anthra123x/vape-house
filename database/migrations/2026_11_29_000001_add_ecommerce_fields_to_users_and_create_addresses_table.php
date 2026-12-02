<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 32)->default('customer')->after('email');
            $table->string('phone', 32)->nullable()->after('role');
            $table->string('document_id', 32)->nullable()->after('phone');
            $table->date('birth_date')->nullable()->after('document_id');
            $table->timestamp('age_verified_at')->nullable()->after('birth_date');
            $table->unsignedInteger('loyalty_points')->default(0)->after('age_verified_at');
            $table->unsignedBigInteger('lifetime_spent_cop')->default(0)->after('loyalty_points');
        });

        Schema::create('user_addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('label', 64);
            $table->string('recipient_name', 120);
            $table->string('phone', 32);
            $table->string('department', 80);
            $table->string('city', 80);
            $table->string('address_line', 200);
            $table->string('neighborhood', 100)->nullable();
            $table->string('notes', 255)->nullable();
            $table->boolean('is_default')->default(false);
            $table->timestamps();

            $table->index(['user_id', 'is_default']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_addresses');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'role',
                'phone',
                'document_id',
                'birth_date',
                'age_verified_at',
                'loyalty_points',
                'lifetime_spent_cop',
            ]);
        });
    }
};

