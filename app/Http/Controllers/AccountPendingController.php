<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AccountPendingController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($user->isApproved()) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('auth/account-pending', [
            'status' => $user->account_status->value,
            'status_label' => $user->account_status->label(),
            'email' => $user->email,
        ]);
    }
}
