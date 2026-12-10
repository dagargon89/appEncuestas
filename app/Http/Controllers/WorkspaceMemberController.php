<?php

namespace App\Http\Controllers;

use App\Enums\WorkspaceRole;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceMemberController extends Controller
{
    public function index(Request $request, Workspace $workspace): Response
    {
        Gate::authorize('view', $workspace);

        /** @var User $currentUser */
        $currentUser = $request->user();
        $role = $currentUser->roleInWorkspace($workspace);

        $members = $workspace->users()
            ->orderBy('name')
            ->get()
            ->map(function (User $member): array {
                /** @var Pivot $pivot */
                $pivot = $member->getRelationValue('pivot');
                /** @var string $roleValue */
                $roleValue = $pivot->getAttribute('role');
                $memberRole = WorkspaceRole::from($roleValue);

                return [
                    'id' => $member->id,
                    'name' => $member->name,
                    'email' => $member->email,
                    'role' => $memberRole->value,
                    'role_label' => $memberRole->label(),
                ];
            });

        return Inertia::render('workspaces/members', [
            'workspace' => [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'slug' => $workspace->slug,
            ],
            'members' => $members,
            'roles' => array_map(fn (WorkspaceRole $r): array => [
                'value' => $r->value,
                'label' => $r->label(),
            ], WorkspaceRole::cases()),
            'can_manage_members' => $role?->canManageMembers() ?? false,
        ]);
    }

    public function store(Request $request, Workspace $workspace): RedirectResponse
    {
        Gate::authorize('manageMembers', $workspace);

        /** @var array{email: string, role: string} $validated */
        $validated = $request->validate([
            'email' => ['required', 'email', 'exists:users,email'],
            'role' => ['required', Rule::enum(WorkspaceRole::class)],
        ]);

        $member = User::where('email', $validated['email'])->firstOrFail();

        if ($workspace->users()->where('user_id', $member->id)->exists()) {
            throw ValidationException::withMessages([
                'email' => 'Este usuario ya pertenece al workspace.',
            ]);
        }

        $workspace->users()->attach($member->id, [
            'role' => $validated['role'],
        ]);

        return back();
    }

    public function update(Request $request, Workspace $workspace, User $user): RedirectResponse
    {
        Gate::authorize('manageMembers', $workspace);

        /** @var array{role: string} $validated */
        $validated = $request->validate([
            'role' => ['required', Rule::enum(WorkspaceRole::class)],
        ]);

        $currentRole = $user->roleInWorkspace($workspace);
        if (! $currentRole) {
            abort(404);
        }

        if ($currentRole === WorkspaceRole::Owner && $validated['role'] !== WorkspaceRole::Owner->value) {
            $ownersCount = $workspace->users()
                ->wherePivot('role', WorkspaceRole::Owner->value)
                ->count();

            if ($ownersCount <= 1) {
                throw ValidationException::withMessages([
                    'role' => 'El workspace debe mantener al menos un propietario.',
                ]);
            }
        }

        $workspace->users()->updateExistingPivot($user->id, [
            'role' => $validated['role'],
        ]);

        return back();
    }

    public function destroy(Workspace $workspace, User $user): RedirectResponse
    {
        Gate::authorize('manageMembers', $workspace);

        $currentRole = $user->roleInWorkspace($workspace);
        if (! $currentRole) {
            abort(404);
        }

        if ($currentRole === WorkspaceRole::Owner) {
            $ownersCount = $workspace->users()
                ->wherePivot('role', WorkspaceRole::Owner->value)
                ->count();

            if ($ownersCount <= 1) {
                throw ValidationException::withMessages([
                    'member' => 'No se puede eliminar al último propietario del workspace.',
                ]);
            }
        }

        $workspace->users()->detach($user->id);

        return back();
    }
}
