<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MonthlyLimit extends Model
{
    protected $table = 'monthly_limits';

    protected $fillable = [
        'period_key',
        'limit_amount',
    ];

    protected $casts = [
        'limit_amount' => 'integer',
    ];
}
