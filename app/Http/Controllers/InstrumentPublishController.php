<?php

namespace App\Http\Controllers;

use App\Models\Instrument;
use App\Services\InstrumentPublisherService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class InstrumentPublishController extends Controller
{
    public function __construct(
        private readonly InstrumentPublisherService $publisher,
    ) {}

    public function store(Request $request, Instrument $instrument): JsonResponse|RedirectResponse
    {
        Gate::authorize('publish', $instrument);

        $version = $this->publisher->publish($instrument);

        if ($request->wantsJson()) {
            return response()->json([
                'version' => [
                    'id' => $version->id,
                    'version_number' => $version->version_number,
                    'published_at' => $version->published_at?->toISOString(),
                    'codebook_snapshot' => $version->codebook_snapshot,
                ],
                'public_url' => route('public.instruments.render', $instrument->slug),
            ], 201);
        }

        return back()->with('published_version', $version->version_number);
    }
}
