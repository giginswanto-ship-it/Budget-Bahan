<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OwnerAuthController extends Controller
{
    public function verify(Request $request): JsonResponse
    {
        $request->validate([
            'pin' => ['required', 'string', 'max:20'],
        ]);

        $expected = (string) config('budget.owner_pin', '220717');
        $provided = trim((string) $request->input('pin'));

        if (! hash_equals($expected, $provided)) {
            return response()->json([
                'ok' => false,
                'message' => 'PIN salah! Akses hanya untuk Owner.',
            ], 403);
        }

        $request->session()->put('owner_unlocked', true);

        return response()->json([
            'ok' => true,
            'isOwnerUnlocked' => true,
            'message' => 'Verifikasi berhasil — Mode Owner aktif.',
        ]);
    }

    public function lock(Request $request): JsonResponse
    {
        $request->session()->forget('owner_unlocked');

        return response()->json([
            'ok' => true,
            'isOwnerUnlocked' => false,
            'message' => 'Mode Owner dikunci kembali.',
        ]);
    }
}
