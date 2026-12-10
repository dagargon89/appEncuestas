<?php

namespace App\Http\Controllers;

use App\Enums\InstrumentEventType;
use App\Enums\SubmissionStatus;
use App\Models\Instrument;
use App\Models\InstrumentEvent;
use App\Models\Submission;
use App\Models\User;
use App\Services\DatasetExportService;
use App\Services\SemanticClusteringService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class InstrumentAnalyticsController extends Controller
{
    public function __construct(
        private readonly DatasetExportService $exporter,
        private readonly SemanticClusteringService $clustering,
    ) {}

    public function show(Request $request, Instrument $instrument): Response
    {
        Gate::authorize('view', $instrument);

        /** @var User $user */
        $user = $request->user();
        $role = $user->roleInWorkspace($instrument->workspace);

        $funnelCounts = InstrumentEvent::where('instrument_id', $instrument->id)
            ->select('event_type', DB::raw('COUNT(DISTINCT session_token) as unique_sessions'))
            ->groupBy('event_type')
            ->pluck('unique_sessions', 'event_type')
            ->all();

        $funnel = [
            'view' => (int) ($funnelCounts[InstrumentEventType::View->value] ?? 0),
            'start' => (int) ($funnelCounts[InstrumentEventType::Start->value] ?? 0),
            'page_view' => (int) ($funnelCounts[InstrumentEventType::PageView->value] ?? 0),
            'block_dropoff' => (int) ($funnelCounts[InstrumentEventType::BlockDropoff->value] ?? 0),
            'complete' => (int) ($funnelCounts[InstrumentEventType::Complete->value] ?? 0),
        ];

        $dropoffs = InstrumentEvent::where('instrument_id', $instrument->id)
            ->where('event_type', InstrumentEventType::BlockDropoff->value)
            ->whereNotNull('block_id')
            ->select('block_id', DB::raw('COUNT(*) as total'))
            ->groupBy('block_id')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($row): array => [
                'block_id' => (string) $row->block_id,
                'count' => (int) $row->getAttribute('total'),
            ]);

        $completedCount = $instrument->submissions()->where('status', SubmissionStatus::Completed->value)->count();
        $inProgressCount = $instrument->submissions()->where('status', SubmissionStatus::InProgress->value)->count();

        $recentSubmissions = $instrument->submissions()
            ->with('instrumentVersion')
            ->where('status', SubmissionStatus::Completed->value)
            ->latest('completed_at')
            ->limit(25)
            ->get()
            ->map(fn (Submission $s): array => [
                'id' => $s->id,
                'version_number' => $s->instrumentVersion?->version_number,
                'completed_at' => $s->completed_at?->toISOString(),
                'duration_ms' => (int) ($s->telemetry['total_duration_ms'] ?? 0),
                'quality_flags' => is_array($s->telemetry['quality_flags'] ?? null) ? $s->telemetry['quality_flags'] : [],
                'computed_scores' => $s->computed_scores,
            ]);

        return Inertia::render('instruments/analytics', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
            ],
            'summary' => [
                'completed' => $completedCount,
                'in_progress' => $inProgressCount,
                'funnel' => $funnel,
                'dropoffs' => $dropoffs,
            ],
            'recent_submissions' => $recentSubmissions,
            'can_audit' => $role?->canAudit() ?? false,
        ]);
    }

    public function exportZip(Instrument $instrument): BinaryFileResponse
    {
        Gate::authorize('exportData', $instrument);

        $zipPath = $this->exporter->buildZipPath($instrument);
        $filename = "dataset-{$instrument->slug}-".now()->format('Ymd-His').'.zip';

        return response()
            ->download($zipPath, $filename, ['Content-Type' => 'application/zip'])
            ->deleteFileAfterSend(true);
    }

    public function cluster(Request $request, Instrument $instrument): JsonResponse
    {
        Gate::authorize('view', $instrument);

        /** @var array{variable_code: string, k?: int} $validated */
        $validated = $request->validate([
            'variable_code' => ['required', 'string', 'max:100'],
            'k' => ['sometimes', 'integer', 'min:1', 'max:10'],
        ]);

        $clusters = $this->clustering->clusterVariable(
            $instrument,
            $validated['variable_code'],
            (int) ($validated['k'] ?? 3),
        );

        return response()->json(['clusters' => $clusters]);
    }
}
