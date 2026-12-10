<?php

namespace App\Http\Controllers;

use App\Enums\WorkspaceRole;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Workspace::class);

        /** @var User $user */
        $user = $request->user();

        $workspaces = $user->workspaces()
            ->withCount(['instruments', 'users'])
            ->orderBy('name')
            ->get()
            ->map(function (Workspace $workspace): array {
                /** @var Pivot $pivot */
                $pivot = $workspace->getRelationValue('pivot');
                /** @var string $roleValue */
                $roleValue = $pivot->getAttribute('role');
                $role = WorkspaceRole::from($roleValue);

                return [
                    'id' => $workspace->id,
                    'name' => $workspace->name,
                    'slug' => $workspace->slug,
                    'role' => $role->value,
                    'role_label' => $role->label(),
                    'instruments_count' => $workspace->instruments_count,
                    'users_count' => $workspace->users_count,
                    'created_at' => $workspace->created_at?->toISOString(),
                ];
            });

        return Inertia::render('workspaces/index', [
            'workspaces' => $workspaces,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Workspace::class);

        /** @var array{name: string} $validated */
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:150'],
        ]);

        /** @var User $user */
        $user = $request->user();

        $workspace = DB::transaction(function () use ($validated, $user): Workspace {
            $baseSlug = Str::slug($validated['name']);
            $slug = $baseSlug !== '' ? $baseSlug : 'workspace';

            if (Workspace::where('slug', $slug)->exists()) {
                $slug .= '-'.Str::lower(Str::random(6));
            }

            $workspace = Workspace::create([
                'name' => $validated['name'],
                'slug' => $slug,
            ]);

            $workspace->users()->attach($user->id, [
                'role' => WorkspaceRole::Owner->value,
            ]);

            return $workspace;
        });

        return redirect()->route('workspaces.show', $workspace);
    }

    public function show(Request $request, Workspace $workspace): Response
    {
        Gate::authorize('view', $workspace);

        /** @var User $user */
        $user = $request->user();
        $role = $user->roleInWorkspace($workspace);

        $instruments = $workspace->instruments()
            ->withCount(['submissions', 'versions'])
            ->latest('updated_at')
            ->get()
            ->map(fn ($instrument): array => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
                'description' => $instrument->description,
                'status' => $instrument->status->value,
                'submissions_count' => $instrument->submissions_count,
                'versions_count' => $instrument->versions_count,
                'updated_at' => $instrument->updated_at?->toISOString(),
            ]);

        return Inertia::render('workspaces/show', [
            'workspace' => [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'slug' => $workspace->slug,
                'settings' => $workspace->settings,
                'role' => $role?->value,
                'role_label' => $role?->label(),
            ],
            'permissions' => [
                'can_design' => $role?->canDesign() ?? false,
                'can_manage_members' => $role?->canManageMembers() ?? false,
                'can_audit' => $role?->canAudit() ?? false,
                'can_view_data' => $role?->canViewData() ?? false,
            ],
            'instruments' => $instruments,
        ]);
    }

    public function update(Request $request, Workspace $workspace): RedirectResponse
    {
        Gate::authorize('update', $workspace);

        /** @var array{name: string, slug?: string} $validated */
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'slug' => ['sometimes', 'string', 'min:2', 'max:160', 'alpha_dash', Rule::unique('workspaces', 'slug')->ignore($workspace->id)],
        ]);

        $workspace->update($validated);

        return back();
    }

    public function destroy(Workspace $workspace): RedirectResponse
    {
        Gate::authorize('delete', $workspace);

        $workspace->delete();

        return redirect()->route('workspaces.index');
    }
}
