<?php

namespace Tests\Feature;

use App\Models\AppSetting;
use App\Models\MonthlyLimit;
use App\Models\Transaction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BudgetControlTest extends TestCase
{
    use RefreshDatabase;

    private function seedBase(): array
    {
        AppSetting::create([
            'id' => 1,
            'title' => 'Print Material Budget Info',
            'subtitle' => 'Kontrol Budget Pembelian Bahan Print',
            'logo_text' => 'PRINT',
            'logo_sub' => 'BUDGET',
            'logo_data_url' => '',
            'default_limit' => 10000000,
            'is_sample_data' => false,
            'sample_banner_dismissed' => true,
        ]);

        MonthlyLimit::create([
            'period_key' => '2026-12',
            'limit_amount' => 10000000,
        ]);

        $tx = Transaction::create([
            'tx_code' => 'tx_init_1',
            'tx_date' => '2026-12-05',
            'period_key' => '2026-12',
            'supplier' => 'PT Warna Mandiri',
            'doc_no' => 'INV-001',
            'material_type' => 'Flexi / Banner',
            'material_spec' => 'Flexi 280gr',
            'qty' => 5,
            'unit' => 'Roll',
            'unit_price' => 1200000,
            'amount' => 6000000,
            'status' => Transaction::STATUS_RECEIVED_UNPAID,
            'notes' => 'Awal',
        ]);

        return [
            'settings' => [
                'title' => 'Print Material Budget Info',
                'subtitle' => 'Kontrol Budget Pembelian Bahan Print',
                'logoText' => 'PRINT',
                'logoSub' => 'BUDGET',
                'logoDataUrl' => '',
                'defaultLimit' => 10000000,
            ],
            'limits' => ['2026-12' => 10000000],
            'transactions' => [$tx->toFrontendArray()],
            'isSampleData' => false,
            'sampleBannerDismissed' => true,
        ];
    }

    public function test_dashboard_renders_exact_ui_and_assets(): void
    {
        $this->seedBase();

        $res = $this->get('/');
        $res->assertOk();
        $res->assertSee('css/styles.css');
        $res->assertSee('js/app.js');
        $res->assertSee('PERMOHONAN PO DISETUJUI');
        $res->assertSee('BARANG SUDAH DITERIMA GUDANG');
        $res->assertSee('SUDAH DILAKUKAN PEMBAYARAN');
        $res->assertSee('BELUM ADA PEMBAYARAN');
        $res->assertSee('Simpan Perubahan');
    }

    public function test_owner_pin_verification_and_lock(): void
    {
        $this->postJson('/api/owner/verify', ['pin' => '000000'])
            ->assertStatus(403)
            ->assertJson(['ok' => false]);

        $this->postJson('/api/owner/verify', ['pin' => '220717'])
            ->assertOk()
            ->assertJson(['ok' => true, 'isOwnerUnlocked' => true]);

        $this->postJson('/api/owner/lock')
            ->assertOk()
            ->assertJson(['ok' => true, 'isOwnerUnlocked' => false]);
    }

    public function test_non_owner_can_add_new_purchase_within_limit_but_cannot_edit_or_delete(): void
    {
        $payload = $this->seedBase();

        // Add new transaction within remaining 4.000.000 -> allowed without Owner PIN
        $payload['transactions'][] = [
            'id' => 'tx_new_1',
            'date' => '2026-12-06',
            'supplier' => 'PT Tinta Prima',
            'docNo' => 'PO-002',
            'materialType' => 'Tinta / Ink',
            'materialSpec' => 'Tinta Eco-Solvent 1L',
            'qty' => 4,
            'unit' => 'Liter',
            'unitPrice' => 500000,
            'amount' => 2000000,
            'status' => 'belum_faktur',
            'notes' => '',
        ];

        $this->postJson('/api/sync', $payload)
            ->assertOk()
            ->assertJson(['ok' => true]);

        $this->assertDatabaseCount('transactions', 2);

        // Attempt to edit existing transaction without Owner PIN -> 403 Forbidden
        $payload['transactions'][0]['amount'] = 5000000;
        $this->postJson('/api/sync', $payload)
            ->assertStatus(403)
            ->assertJson(['code' => 'OWNER_REQUIRED']);

        // Attempt to delete existing transaction without Owner PIN -> 403 Forbidden
        $deletePayload = $payload;
        $deletePayload['transactions'] = [];
        $this->postJson('/api/sync', $deletePayload)
            ->assertStatus(403)
            ->assertJson(['code' => 'OWNER_REQUIRED']);
    }

    public function test_hard_budget_limit_and_payment_restores_available(): void
    {
        $payload = $this->seedBase();

        // Adding 5.000.000 on top of 6.000.000 exceeds 10.000.000 limit -> 422 blocked
        $payload['transactions'][] = [
            'id' => 'tx_over_1',
            'date' => '2026-12-07',
            'supplier' => 'CV Grafika',
            'docNo' => 'PO-003',
            'materialType' => 'Sticker / Vinyl',
            'materialSpec' => 'Vinyl Glossy',
            'qty' => 5,
            'unit' => 'Roll',
            'unitPrice' => 1000000,
            'amount' => 5000000,
            'status' => 'belum_faktur',
            'notes' => '',
        ];

        $this->postJson('/api/sync', $payload)
            ->assertStatus(422)
            ->assertJson(['code' => 'BUDGET_EXCEEDED']);

        // Unlock Owner with PIN 220717, mark first tx (6.000.000) as Sudah Dilakukan Pembayaran
        // Now Used becomes 0 + 5.000.000 = 5.000.000 <= 10.000.000 -> succeeds!
        $this->postJson('/api/owner/verify', ['pin' => '220717'])->assertOk();
        $payload['transactions'][0]['status'] = 'sudah_bayar';

        $this->postJson('/api/sync', $payload)
            ->assertOk()
            ->assertJson(['ok' => true]);

        $this->assertDatabaseHas('transactions', [
            'tx_code' => 'tx_init_1',
            'status' => 'sudah_bayar',
        ]);
        $this->assertDatabaseHas('transactions', [
            'tx_code' => 'tx_over_1',
            'amount' => 5000000,
        ]);
    }
}
