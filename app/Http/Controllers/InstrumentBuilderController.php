<?php

namespace App\Http\Controllers;

use App\Models\Instrument;
use App\Models\User;
use App\Services\SchemaNormalizerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class InstrumentBuilderController extends Controller
{
    public function __construct(
        private readonly SchemaNormalizerService $normalizer,
    ) {}

    public function edit(Request $request, Instrument $instrument): Response
    {
        Gate::authorize('update', $instrument);

        /** @var User $user */
        $user = $request->user();
        $role = $user->roleInWorkspace($instrument->workspace);

        return Inertia::render('instruments/builder', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
                'slug' => $instrument->workspace->slug,
                'default_theme' => $instrument->workspace->default_theme,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
                'description' => $instrument->description,
                'status' => $instrument->status->value,
                'draft_schema' => $instrument->draft_schema,
                'theme_config' => $instrument->theme_config,
                'settings' => $instrument->settings,
                'updated_at' => $instrument->updated_at?->toISOString(),
            ],
            'permissions' => [
                'can_design' => $role?->canDesign() ?? false,
            ],
        ]);
    }

    public function saveDraft(Request $request, Instrument $instrument): JsonResponse
    {
        Gate::authorize('update', $instrument);

        /** @var array<string, mixed> $validated */
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'min:2', 'max:255'],
            'editor_doc' => ['sometimes', 'array'],
            'blocks' => ['sometimes', 'array'],
            'meta' => ['sometimes', 'array'],
            'dimensions' => ['sometimes', 'array'],
            'logic' => ['sometimes', 'array'],
            'default_locale' => ['sometimes', 'string', 'max:10'],
            'available_locales' => ['sometimes', 'array'],
            'translations' => ['sometimes', 'array'],
            'theme_config' => ['sometimes', 'array'],
            'settings' => ['sometimes', 'array'],
        ]);

        $normalized = $this->normalizer->normalize([
            'editor_doc' => $validated['editor_doc'] ?? ($instrument->draft_schema['editor_doc'] ?? null),
            'blocks' => $validated['blocks'] ?? ($instrument->draft_schema['blocks'] ?? []),
            'meta' => $validated['meta'] ?? ($instrument->draft_schema['meta'] ?? []),
            'dimensions' => $validated['dimensions'] ?? ($instrument->draft_schema['dimensions'] ?? []),
            'logic' => $validated['logic'] ?? ($instrument->draft_schema['logic'] ?? []),
            'default_locale' => $validated['default_locale'] ?? ($instrument->draft_schema['default_locale'] ?? 'es'),
            'available_locales' => $validated['available_locales'] ?? ($instrument->draft_schema['available_locales'] ?? ['es']),
            'translations' => $validated['translations'] ?? ($instrument->draft_schema['translations'] ?? []),
        ]);

        $updates = ['draft_schema' => $normalized];
        if (isset($validated['title'])) {
            $updates['title'] = $validated['title'];
        }
        if (isset($validated['theme_config'])) {
            $updates['theme_config'] = $validated['theme_config'];
        }
        if (isset($validated['settings'])) {
            $updates['settings'] = $validated['settings'];
        }

        $instrument->update($updates);

        return response()->json([
            'saved_at' => $instrument->updated_at?->toISOString(),
            'draft_schema' => $instrument->draft_schema,
        ]);
    }

    public function preview(Instrument $instrument): Response
    {
        Gate::authorize('view', $instrument);

        return Inertia::render('instruments/preview', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'description' => $instrument->description,
                'draft_schema' => $instrument->draft_schema,
                'theme_config' => $instrument->theme_config,
            ],
        ]);
    }
}
