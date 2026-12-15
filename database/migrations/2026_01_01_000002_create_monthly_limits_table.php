<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('monthly_limits', function (Blueprint $table) {
            $table->id();
            $table->char('period_key', 7)->unique(); // Format: YYYY-MM
            $table->unsignedBigInteger('limit_amount')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('monthly_limits');
    }
};
