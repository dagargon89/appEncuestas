<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AccountStatus;
use App\Enums\SystemRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class AdminUserController extends Controller
{
    public function index(Request $request): Response
    {
        $statusFilter = $request->query('status');
        $allowedStatuses = ['pending', 'approved', 'suspended'];
        $activeStatus = is_string($statusFilter) && in_array($statusFilter, $allowedStatuses, true)
            ? $statusFilter
            : 'all';

        $usersQuery = User::query()
            ->withCount('workspaces')
            ->orderByRaw("CASE WHEN account_status = 'pending' THEN 0 WHEN account_status = 'approved' THEN 1 ELSE 2 END")
            ->orderByDesc('created_at');

        if ($activeStatus !== 'all') {
            $usersQuery->where('account_status', $activeStatus);
        }

        $users = $usersQuery->get()->map(fn (User $user): array => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'system_role' => $user->system_role->value,
            'system_role_label' => $user->system_role->label(),
            'account_status' => $user->account_status->value,
            'account_status_label' => $user->account_status->label(),
            'can_create_workspaces' => $user->can_create_workspaces,
            'workspaces_count' => (int) $user->getAttribute('workspaces_count'),
            'approved_at' => $user->approved_at?->toIso8601String(),
            'created_at' => $user->created_at?->toIso8601String(),
        ])->values()->all();

        $counts = [
            'all' => User::query()->count(),
            'pending' => User::query()->where('account_status', AccountStatus::Pending)->count(),
            'approved' => User::query()->where('account_status', AccountStatus::Approved)->count(),
            'suspended' => User::query()->where('account_status', AccountStatus::Suspended)->count(),
            'admins' => User::query()
                ->where('system_role', SystemRole::Admin)
                ->where('account_status', AccountStatus::Approved)
                ->count(),
        ];

        return Inertia::render('admin/users', [
            'users' => $users,
            'counts' => $counts,
            'active_status' => $activeStatus,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var array{name: string, email: string, password: string, system_role: string, can_create_workspaces?: bool} $validated */
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class)],
            'password' => ['required', Password::defaults()],
            'system_role' => ['required', Rule::enum(SystemRole::class)],
            'can_create_workspaces' => ['sometimes', 'boolean'],
        ]);

        /** @var User $actor */
        $actor = $request->user();
        $role = SystemRole::from($validated['system_role']);

        User::query()->create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'email_verified_at' => now(),
            'system_role' => $role,
            'account_status' => AccountStatus::Approved,
            'can_create_workspaces' => $role === SystemRole::Admin ? true : (bool) ($validated['can_create_workspaces'] ?? false),
            'approved_at' => now(),
            'approved_by' => $actor->id,
        ]);

        return back();
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        /** @var array{account_status?: string, system_role?: string, can_create_workspaces?: bool} $validated */
        $validated = $request->validate([
            'account_status' => ['sometimes', Rule::enum(AccountStatus::class)],
            'system_role' => ['sometimes', Rule::enum(SystemRole::class)],
            'can_create_workspaces' => ['sometimes', 'boolean'],
        ]);

        /** @var User $actor */
        $actor = $request->user();

        $nextStatus = isset($validated['account_status'])
            ? AccountStatus::from($validated['account_status'])
            : $user->account_status;

        $nextRole = isset($validated['system_role'])
            ? SystemRole::from($validated['system_role'])
            : $user->system_role;

        $wasActiveAdmin = $user->isAdmin() && $user->isApproved();
        $willRemainActiveAdmin = $nextRole === SystemRole::Admin && $nextStatus === AccountStatus::Approved;

        if ($wasActiveAdmin && ! $willRemainActiveAdmin) {
            $otherActiveAdmins = User::query()
                ->where('id', '!=', $user->id)
                ->where('system_role', SystemRole::Admin)
                ->where('account_status', AccountStatus::Approved)
                ->count();

            if ($otherActiveAdmins === 0) {
                return back()->withErrors([
                    'user' => 'Debe existir al menos un administrador activo en la plataforma.',
                ]);
            }
        }

        $updates = [
            'account_status' => $nextStatus,
            'system_role' => $nextRole,
            'can_create_workspaces' => $nextRole === SystemRole::Admin
                ? true
                : (bool) ($validated['can_create_workspaces'] ?? $user->can_create_workspaces),
        ];

        if ($nextStatus === AccountStatus::Approved && $user->approved_at === null) {
            $updates['approved_at'] = now();
            $updates['approved_by'] = $actor->id;
        }

        $user->update($updates);

        return back();
    }
}
