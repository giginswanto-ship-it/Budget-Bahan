<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use App\Models\MonthlyLimit;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;

class BudgetController extends Controller
{
    public function index(Request $request): View
    {
        // Always start page load with Owner Mode locked unless unlocked during active session?
        // To match security expectation on reload, keep session lock optional or respect session:
        // Resetting owner_unlocked on full page load matches previous behavior where refresh re-locks Owner mode.
        $request->session()->forget('owner_unlocked');

        return view('dashboard', [
            'initialState' => $this->buildStatePayload($request),
        ]);
    }

    public function state(Request $request): JsonResponse
    {
        return response()->json($this->buildStatePayload($request));
    }

    public function dismissSampleBanner(Request $request): JsonResponse
    {
        $setting = AppSetting::current();
        $setting->sample_banner_dismissed = true;
        $setting->save();

        return response()->json(['ok' => true]);
    }

    public function sync(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array'],
            'settings.title' => ['required', 'string', 'max:160'],
            'settings.subtitle' => ['nullable', 'string', 'max:255'],
            'settings.logoText' => ['nullable', 'string', 'max:20'],
            'settings.logoSub' => ['nullable', 'string', 'max:20'],
            'settings.logoDataUrl' => ['nullable', 'string', 'max:1500000'],
            'settings.defaultLimit' => ['required', 'integer', 'min:0'],
            'isSampleData' => ['required', 'boolean'],
            'sampleBannerDismissed' => ['required', 'boolean'],
            'limits' => ['present', 'array'],
            'transactions' => ['present', 'array'],
            'transactions.*.id' => ['required', 'string', 'max:64'],
            'transactions.*.date' => ['required', 'date_format:Y-m-d'],
            'transactions.*.supplier' => ['required', 'string', 'max:180'],
            'transactions.*.docNo' => ['nullable', 'string', 'max:120'],
            'transactions.*.materialType' => ['nullable', 'string', 'max:120'],
            'transactions.*.materialSpec' => ['required', 'string', 'max:255'],
            'transactions.*.qty' => ['required', 'numeric', 'min:0.01'],
            'transactions.*.unit' => ['nullable', 'string', 'max:40'],
            'transactions.*.unitPrice' => ['nullable', 'numeric', 'min:0'],
            'transactions.*.amount' => ['required', 'integer', 'min:1'],
            'transactions.*.status' => ['required', 'string', 'in:belum_faktur,sudah_faktur,sudah_bayar,belum_sj'],
            'transactions.*.notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $isOwner = (bool) $request->session()->get('owner_unlocked', false);

        // Normalize incoming limits
        $incomingLimits = [];
        foreach ($validated['limits'] as $periodKey => $limitVal) {
            if (! preg_match('/^\d{4}-\d{2}$/', (string) $periodKey)) {
                return response()->json([
                    'ok' => false,
                    'message' => "Format periode limit tidak valid: {$periodKey}",
                ], 422);
            }
            $incomingLimits[(string) $periodKey] = max(0, (int) round((float) $limitVal));
        }

        // Normalize incoming transactions
        $incomingTxs = [];
        foreach ($validated['transactions'] as $tx) {
            $status = $tx['status'] === 'belum_sj' ? Transaction::STATUS_RECEIVED_UNPAID : $tx['status'];
            $txCode = (string) $tx['id'];
            $incomingTxs[$txCode] = [
                'tx_code' => $txCode,
                'tx_date' => $tx['date'],
                'period_key' => substr($tx['date'], 0, 7),
                'supplier' => trim($tx['supplier']),
                'doc_no' => trim((string) ($tx['docNo'] ?? '')),
                'material_type' => trim((string) ($tx['materialType'] ?? 'Lainnya')) ?: 'Lainnya',
                'material_spec' => trim($tx['materialSpec']),
                'qty' => round((float) $tx['qty'], 2),
                'unit' => trim((string) ($tx['unit'] ?? 'Pcs')) ?: 'Pcs',
                'unit_price' => max(0, (int) round((float) ($tx['unitPrice'] ?? 0))),
                'amount' => max(1, (int) $tx['amount']),
                'status' => $status,
                'notes' => trim((string) ($tx['notes'] ?? '')),
            ];
        }

        // Load existing DB state to enforce Owner-Only rule on edit / status-change / delete / limit / settings
        $currentSetting = AppSetting::current();
        $currentLimits = MonthlyLimit::pluck('limit_amount', 'period_key')
            ->map(fn ($v) => (int) $v)
            ->toArray();
        $currentTxs = Transaction::all()->keyBy('tx_code');

        $requiresOwner = false;

        // 1. Check if settings changed
        $inSet = $validated['settings'];
        if (
            trim($inSet['title']) !== (string) $currentSetting->title ||
            trim((string) ($inSet['subtitle'] ?? '')) !== (string) ($currentSetting->subtitle ?? '') ||
            trim((string) ($inSet['logoText'] ?? 'PRINT')) !== (string) $currentSetting->logo_text ||
            trim((string) ($inSet['logoSub'] ?? 'BUDGET')) !== (string) $currentSetting->logo_sub ||
            (string) ($inSet['logoDataUrl'] ?? '') !== (string) ($currentSetting->logo_data_url ?? '') ||
            (int) $inSet['defaultLimit'] !== (int) $currentSetting->default_limit ||
            (bool) $validated['isSampleData'] !== (bool) $currentSetting->is_sample_data
        ) {
            $requiresOwner = true;
        }

        // 2. Check if monthly limits changed
        if (! $requiresOwner) {
            ksort($currentLimits);
            $sortedIncomingLimits = $incomingLimits;
            ksort($sortedIncomingLimits);
            if ($currentLimits !== $sortedIncomingLimits) {
                $requiresOwner = true;
            }
        }

        // 3. Check if any existing transaction was deleted or modified (including status change)
        if (! $requiresOwner) {
            foreach ($currentTxs as $code => $existing) {
                if (! isset($incomingTxs[$code])) {
                    $requiresOwner = true; // Deleted existing transaction
                    break;
                }
                $inc = $incomingTxs[$code];
                if (
                    substr((string) $existing->tx_date, 0, 10) !== $inc['tx_date'] ||
                    (string) $existing->supplier !== $inc['supplier'] ||
                    (string) ($existing->doc_no ?? '') !== $inc['doc_no'] ||
                    (string) $existing->material_type !== $inc['material_type'] ||
                    (string) $existing->material_spec !== $inc['material_spec'] ||
                    abs((float) $existing->qty - (float) $inc['qty']) > 0.001 ||
                    (string) $existing->unit !== $inc['unit'] ||
                    (int) $existing->unit_price !== (int) $inc['unit_price'] ||
                    (int) $existing->amount !== (int) $inc['amount'] ||
                    (string) $existing->status !== $inc['status'] ||
                    (string) ($existing->notes ?? '') !== $inc['notes']
                ) {
                    $requiresOwner = true; // Edited existing transaction
                    break;
                }
            }
        }

        if ($requiresOwner && ! $isOwner) {
            return response()->json([
                'ok' => false,
                'code' => 'OWNER_REQUIRED',
                'message' => 'Ditolak oleh server: Hanya Owner (PIN) yang boleh mengubah, mengedit, atau menghapus data.',
            ], 403);
        }

        // 4. Server-side Hard Budget Limit Enforcement per month
        // Used = Permohonan PO Disetujui (belum_faktur) + Barang Sudah Diterima Gudang Belum Bayar (sudah_faktur)
        // Sudah Dilakukan Pembayaran (sudah_bayar) reduces Used & restores Available
        $defaultLimit = (int) $inSet['defaultLimit'];
        $usedByMonth = [];
        foreach ($incomingTxs as $tx) {
            if ($tx['status'] === Transaction::STATUS_PAID) {
                continue;
            }
            $pk = $tx['period_key'];
            $usedByMonth[$pk] = ($usedByMonth[$pk] ?? 0) + $tx['amount'];
        }

        foreach ($usedByMonth as $pk => $usedAmount) {
            $monthLimit = array_key_exists($pk, $incomingLimits) ? $incomingLimits[$pk] : $defaultLimit;
            if ($monthLimit <= 0 || $usedAmount > $monthLimit) {
                $deficit = max(0, $usedAmount - $monthLimit);
                $fmtDeficit = number_format($deficit, 0, ',', '.');
                return response()->json([
                    'ok' => false,
                    'code' => 'BUDGET_EXCEEDED',
                    'message' => "DIBLOKIR SERVER: Total Used periode {$pk} melebihi Budget Limit sebesar Rp {$fmtDeficit}!",
                ], 422);
            }
        }

        // 5. Persist atomically inside SQL Transaction
        DB::transaction(function () use ($currentSetting, $inSet, $validated, $incomingLimits, $incomingTxs, $currentTxs) {
            $currentSetting->fill([
                'title' => trim($inSet['title']) ?: 'Print Material Budget Info',
                'subtitle' => trim((string) ($inSet['subtitle'] ?? '')),
                'logo_text' => trim((string) ($inSet['logoText'] ?? 'PRINT')) ?: 'PRINT',
                'logo_sub' => trim((string) ($inSet['logoSub'] ?? 'BUDGET')) ?: 'BUDGET',
                'logo_data_url' => (string) ($inSet['logoDataUrl'] ?? ''),
                'default_limit' => (int) $inSet['defaultLimit'],
                'is_sample_data' => (bool) $validated['isSampleData'],
                'sample_banner_dismissed' => (bool) $validated['sampleBannerDismissed'],
            ]);
            $currentSetting->save();

            // Sync Monthly Limits
            $keepPeriods = array_keys($incomingLimits);
            if (empty($keepPeriods)) {
                MonthlyLimit::query()->delete();
            } else {
                MonthlyLimit::whereNotIn('period_key', $keepPeriods)->delete();
                foreach ($incomingLimits as $pk => $amt) {
                    MonthlyLimit::updateOrCreate(
                        ['period_key' => $pk],
                        ['limit_amount' => $amt]
                    );
                }
            }

            // Sync Transactions
            $incomingCodes = array_keys($incomingTxs);
            $codesToDelete = $currentTxs->keys()->diff($incomingCodes)->values()->all();
            if (! empty($codesToDelete)) {
                Transaction::whereIn('tx_code', $codesToDelete)->delete();
            }

            foreach ($incomingTxs as $code => $txData) {
                Transaction::updateOrCreate(
                    ['tx_code' => $code],
                    $txData
                );
            }
        });

        return response()->json([
            'ok' => true,
            'savedAt' => now()->format('H:i:s'),
            'state' => $this->buildStatePayload($request),
            'message' => 'Semua perubahan berhasil disimpan ke database SQL.',
        ]);
    }

    private function buildStatePayload(Request $request): array
    {
        $setting = AppSetting::current();
        $limits = MonthlyLimit::orderBy('period_key')
            ->pluck('limit_amount', 'period_key')
            ->map(fn ($v) => (int) $v)
            ->toArray();

        $transactions = Transaction::orderByDesc('tx_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Transaction $tx) => $tx->toFrontendArray())
            ->values()
            ->all();

        return [
            'settings' => [
                'title' => $setting->title,
                'subtitle' => $setting->subtitle ?? '',
                'logoText' => $setting->logo_text,
                'logoSub' => $setting->logo_sub,
                'logoDataUrl' => $setting->logo_data_url ?? '',
                'defaultLimit' => (int) $setting->default_limit,
            ],
            'limits' => (object) $limits,
            'transactions' => $transactions,
            'isSampleData' => (bool) $setting->is_sample_data,
            'sampleBannerDismissed' => (bool) $setting->sample_banner_dismissed,
            'isOwnerUnlocked' => (bool) $request->session()->get('owner_unlocked', false),
            'dbDriver' => config('database.default'),
        ];
    }
}
