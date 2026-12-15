<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppSetting extends Model
{
    protected $table = 'app_settings';

    protected $fillable = [
        'title',
        'subtitle',
        'logo_text',
        'logo_sub',
        'logo_data_url',
        'default_limit',
        'is_sample_data',
        'sample_banner_dismissed',
    ];

    protected $casts = [
        'default_limit' => 'integer',
        'is_sample_data' => 'boolean',
        'sample_banner_dismissed' => 'boolean',
    ];

    public static function current(): self
    {
        return static::firstOrCreate(
            ['id' => 1],
            [
                'title' => 'Print Material Budget Info',
                'subtitle' => 'Kontrol Budget Pembelian Bahan Print — Proteksi Limit Aktif',
                'logo_text' => 'PRINT',
                'logo_sub' => 'BUDGET',
                'logo_data_url' => '',
                'default_limit' => config('budget.default_limit', 220000000),
                'is_sample_data' => false,
                'sample_banner_dismissed' => false,
            ]
        );
    }
}
