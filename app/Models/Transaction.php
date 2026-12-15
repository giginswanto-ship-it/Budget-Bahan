<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    protected $table = 'transactions';

    public const STATUS_PO_APPROVED = 'belum_faktur';
    public const STATUS_RECEIVED_UNPAID = 'sudah_faktur';
    public const STATUS_PAID = 'sudah_bayar';

    public const VALID_STATUSES = [
        self::STATUS_PO_APPROVED,
        self::STATUS_RECEIVED_UNPAID,
        self::STATUS_PAID,
    ];

    protected $fillable = [
        'tx_code',
        'tx_date',
        'period_key',
        'supplier',
        'doc_no',
        'material_type',
        'material_spec',
        'qty',
        'unit',
        'unit_price',
        'amount',
        'status',
        'notes',
    ];

    protected $casts = [
        'qty' => 'float',
        'unit_price' => 'integer',
        'amount' => 'integer',
    ];

    public function toFrontendArray(): array
    {
        return [
            'id' => $this->tx_code,
            'date' => substr((string) $this->tx_date, 0, 10),
            'supplier' => $this->supplier,
            'docNo' => $this->doc_no ?? '',
            'materialType' => $this->material_type,
            'materialSpec' => $this->material_spec,
            'qty' => (float) $this->qty,
            'unit' => $this->unit,
            'unitPrice' => (int) $this->unit_price,
            'amount' => (int) $this->amount,
            'status' => $this->status,
            'notes' => $this->notes ?? '',
        ];
    }
}
