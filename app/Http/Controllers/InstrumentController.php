<?php

namespace App\Http\Controllers;

use App\Enums\InstrumentStatus;
use App\Models\Instrument;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class InstrumentController extends Controller
{
    public function store(Request $request, Workspace $workspace): RedirectResponse
    {
        Gate::authorize('create', [Instrument::class, $workspace]);

        /** @var array{title: string, description?: string|null} $validated */
        $validated = $request->validate([
            'title' => ['required', 'string', 'min:2', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $baseSlug = Str::slug($validated['title']);
        $slug = $baseSlug !== '' ? $baseSlug : 'instrumento';

        if (Instrument::where('slug', $slug)->exists()) {
            $slug .= '-'.Str::lower(Str::random(6));
        }

        $instrument = $workspace->instruments()->create([
            'title' => $validated['title'],
            'slug' => $slug,
            'description' => $validated['description'] ?? null,
            'status' => InstrumentStatus::Draft,
        ]);

        return redirect()->route('instruments.show', $instrument);
    }

    public function show(Request $request, Instrument $instrument): Response
    {
        Gate::authorize('view', $instrument);

        /** @var User $user */
        $user = $request->user();
        $role = $user->roleInWorkspace($instrument->workspace);

        return Inertia::render('instruments/show', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
                'slug' => $instrument->workspace->slug,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
                'description' => $instrument->description,
                'status' => $instrument->status->value,
                'settings' => $instrument->settings,
                'updated_at' => $instrument->updated_at?->toISOString(),
            ],
            'permissions' => [
                'can_design' => $role?->canDesign() ?? false,
                'can_manage_integrations' => $role?->canManageIntegrations() ?? false,
                'can_audit' => $role?->canAudit() ?? false,
                'can_view_data' => $role?->canViewData() ?? false,
            ],
        ]);
    }

    public function update(Request $request, Instrument $instrument): RedirectResponse
    {
        Gate::authorize('update', $instrument);

        /** @var array{title: string, description?: string|null, settings?: array<string, mixed>} $validated */
        $validated = $request->validate([
            'title' => ['required', 'string', 'min:2', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'settings' => ['sometimes', 'array'],
        ]);

        $instrument->update($validated);

        return back();
    }

    public function destroy(Instrument $instrument): RedirectResponse
    {
        Gate::authorize('delete', $instrument);

        $workspace = $instrument->workspace;
        $instrument->delete();

        return redirect()->route('workspaces.show', $workspace);
    }
}
