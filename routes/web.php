<?php

use App\Http\Controllers\BudgetController;
use App\Http\Controllers\OwnerAuthController;
use Illuminate\Support\Facades\Route;

Route::get('/', [BudgetController::class, 'index'])->name('dashboard');

Route::prefix('api')->group(function () {
    Route::get('/state', [BudgetController::class, 'state'])->name('api.state');
    Route::post('/sync', [BudgetController::class, 'sync'])->name('api.sync');
    Route::post('/sample-banner/dismiss', [BudgetController::class, 'dismissSampleBanner'])->name('api.sample.dismiss');
    Route::post('/owner/verify', [OwnerAuthController::class, 'verify'])->name('api.owner.verify');
    Route::post('/owner/lock', [OwnerAuthController::class, 'lock'])->name('api.owner.lock');
});
