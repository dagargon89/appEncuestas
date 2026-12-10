<?php

namespace App\Http\Controllers;

use App\Models\Instrument;
use App\Models\InstrumentVersion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class InstrumentCodebookController extends Controller
{
    public function show(Request $request, Instrument $instrument): Response
    {
        Gate::authorize('view', $instrument);

        $versions = $instrument->versions()
            ->orderByDesc('version_number')
            ->get();

        $requestedVersion = is_numeric($request->query('version')) ? (int) $request->query('version') : null;

        /** @var InstrumentVersion|null $selected */
        $selected = $requestedVersion !== null
            ? $versions->firstWhere('version_number', $requestedVersion)
            : $versions->first();

        return Inertia::render('instruments/codebook', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
            ],
            'versions' => $versions->map(fn (InstrumentVersion $v): array => [
                'id' => $v->id,
                'version_number' => $v->version_number,
                'published_at' => $v->published_at?->toISOString(),
            ]),
            'selected_version' => $selected !== null ? [
                'id' => $selected->id,
                'version_number' => $selected->version_number,
                'published_at' => $selected->published_at?->toISOString(),
                'codebook_snapshot' => $selected->codebook_snapshot,
            ] : null,
        ]);
    }
}
