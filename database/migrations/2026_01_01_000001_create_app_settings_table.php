<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('app_settings', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160)->default('Print Material Budget Info');
            $table->string('subtitle', 255)->nullable();
            $table->string('logo_text', 20)->default('PRINT');
            $table->string('logo_sub', 20)->default('BUDGET');
            $table->longText('logo_data_url')->nullable();
            $table->unsignedBigInteger('default_limit')->default(220000000);
            $table->boolean('is_sample_data')->default(true);
            $table->boolean('sample_banner_dismissed')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_settings');
    }
};
