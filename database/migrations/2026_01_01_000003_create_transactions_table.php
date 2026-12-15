<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->string('tx_code', 64)->unique();
            $table->date('tx_date')->index();
            $table->char('period_key', 7)->index(); // Format: YYYY-MM
            $table->string('supplier', 180)->index();
            $table->string('doc_no', 120)->nullable();
            $table->string('material_type', 120)->default('Lainnya')->index();
            $table->string('material_spec', 255);
            $table->decimal('qty', 12, 2)->default(1);
            $table->string('unit', 40)->default('Pcs');
            $table->unsignedBigInteger('unit_price')->default(0);
            $table->unsignedBigInteger('amount');
            $table->string('status', 30)->default('belum_faktur')->index();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};
