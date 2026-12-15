<?php

namespace Database\Seeders;

use App\Models\AppSetting;
use App\Models\MonthlyLimit;
use App\Models\Transaction;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $year = (int) date('Y');
        $month = (int) date('m');
        $periodKey = sprintf('%04d-%02d', $year, $month);
        $makeDate = fn (int $day): string => sprintf('%04d-%02d-%02d', $year, $month, $day);

        AppSetting::updateOrCreate(
            ['id' => 1],
            [
                'title' => 'Print Material Budget Info',
                'subtitle' => 'Kontrol Budget Pembelian Bahan Print — Proteksi Limit Aktif',
                'logo_text' => 'PRINT',
                'logo_sub' => 'BUDGET',
                'logo_data_url' => '',
                'default_limit' => 220000000,
                'is_sample_data' => true,
                'sample_banner_dismissed' => false,
            ]
        );

        MonthlyLimit::updateOrCreate(
            ['period_key' => $periodKey],
            ['limit_amount' => 220000000]
        );

        if (Transaction::count() === 0) {
            $samples = [
                [
                    'tx_code' => 'tx_sample_001',
                    'tx_date' => $makeDate(2),
                    'period_key' => $periodKey,
                    'supplier' => 'PT Warna Mandiri Digital',
                    'doc_no' => 'INV-WM-2601',
                    'material_type' => 'Flexi / Banner',
                    'material_spec' => 'Flexi China Frontlite 280gr (3.2m x 70m)',
                    'qty' => 35,
                    'unit' => 'Roll',
                    'unit_price' => 1350000,
                    'amount' => 47250000,
                    'status' => Transaction::STATUS_RECEIVED_UNPAID,
                    'notes' => 'Stok cetak spanduk & baliho bulanan',
                ],
                [
                    'tx_code' => 'tx_sample_002',
                    'tx_date' => $makeDate(5),
                    'period_key' => $periodKey,
                    'supplier' => 'CV Grafika Media Nusantara',
                    'doc_no' => 'INV-GMN-0892',
                    'material_type' => 'Sticker / Vinyl',
                    'material_spec' => 'Vinyl Ritrama Glossy White 1.27m x 50m',
                    'qty' => 20,
                    'unit' => 'Roll',
                    'unit_price' => 1850000,
                    'amount' => 37000000,
                    'status' => Transaction::STATUS_RECEIVED_UNPAID,
                    'notes' => 'Branding kendaraan & stiker outdoor',
                ],
                [
                    'tx_code' => 'tx_sample_003',
                    'tx_date' => $makeDate(8),
                    'period_key' => $periodKey,
                    'supplier' => 'PT Tinta Prima Solusi',
                    'doc_no' => 'INV-TPS-4410',
                    'material_type' => 'Tinta / Ink',
                    'material_spec' => 'Tinta Eco-Solvent CMYK Premium 1L',
                    'qty' => 48,
                    'unit' => 'Liter',
                    'unit_price' => 525000,
                    'amount' => 25200000,
                    'status' => Transaction::STATUS_RECEIVED_UNPAID,
                    'notes' => 'Restock 12 set CMYK',
                ],
                [
                    'tx_code' => 'tx_sample_004',
                    'tx_date' => $makeDate(10),
                    'period_key' => $periodKey,
                    'supplier' => 'CV Kertas Jaya Abadi',
                    'doc_no' => 'INV-KJA-1120',
                    'material_type' => 'Kertas / Art Paper',
                    'material_spec' => 'Art Carton 260gr A3+ (Plano / Rim)',
                    'qty' => 30,
                    'unit' => 'Rim',
                    'unit_price' => 309186,
                    'amount' => 9275585,
                    'status' => Transaction::STATUS_PAID,
                    'notes' => 'Barang diterima gudang & sudah dilakukan pembayaran',
                ],
                [
                    'tx_code' => 'tx_sample_005',
                    'tx_date' => $makeDate(12),
                    'period_key' => $periodKey,
                    'supplier' => 'CV Grafika Media Nusantara',
                    'doc_no' => 'PO-GMN-0915',
                    'material_type' => 'Laminasi',
                    'material_spec' => 'Laminasi Dingin Glossy & Doff 1.27m x 50m',
                    'qty' => 8,
                    'unit' => 'Roll',
                    'unit_price' => 639551,
                    'amount' => 5116408,
                    'status' => Transaction::STATUS_PO_APPROVED,
                    'notes' => 'Permohonan PO sudah disetujui, menunggu barang masuk gudang',
                ],
                [
                    'tx_code' => 'tx_sample_006',
                    'tx_date' => $makeDate(14),
                    'period_key' => $periodKey,
                    'supplier' => 'PT Display Indoprinting',
                    'doc_no' => 'SJ-2026-078',
                    'material_type' => 'Media Display (X-Banner / Roll-Up)',
                    'material_spec' => 'Roll-Up Banner Aluminium 85x200cm',
                    'qty' => 25,
                    'unit' => 'Pcs',
                    'unit_price' => 185000,
                    'amount' => 4625000,
                    'status' => Transaction::STATUS_PAID,
                    'notes' => 'Barang diterima gudang & sudah dilakukan pembayaran',
                ],
            ];

            foreach ($samples as $item) {
                Transaction::updateOrCreate(['tx_code' => $item['tx_code']], $item);
            }
        }
    }
}
