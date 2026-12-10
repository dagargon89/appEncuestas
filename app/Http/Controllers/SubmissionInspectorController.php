<?php

namespace App\Http\Controllers;

use App\Models\Instrument;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Services\PrivateFileService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SubmissionInspectorController extends Controller
{
    public function __construct(
        private readonly PrivateFileService $fileService,
    ) {}

    public function index(Request $request, Instrument $instrument): Response
    {
        Gate::authorize('view', $instrument);

        /** @var User $user */
        $user = $request->user();
        $role = $user->roleInWorkspace($instrument->workspace);

        $statusFilter = is_string($request->query('status')) ? $request->query('status') : '';

        $query = $instrument->submissions()
            ->with(['instrumentVersion', 'respondentToken'])
            ->withCount('files')
            ->latest('started_at');

        if ($statusFilter !== '') {
            $query->where('status', $statusFilter);
        }

        $submissions = $query->limit(100)->get()->map(fn (Submission $s): array => [
            'id' => $s->id,
            'status' => $s->status->value,
            'version_number' => $s->instrumentVersion !== null ? $s->instrumentVersion->version_number : null,
            'wave' => $s->respondentToken !== null ? $s->respondentToken->wave : null,
            'started_at' => $s->started_at?->toISOString(),
            'completed_at' => $s->completed_at?->toISOString(),
            'duration_ms' => (int) ($s->telemetry['total_duration_ms'] ?? 0),
            'quality_flags' => is_array($s->telemetry['quality_flags'] ?? null) ? $s->telemetry['quality_flags'] : [],
            'computed_scores' => $s->computed_scores,
            'files_count' => (int) $s->getAttribute('files_count'),
        ]);

        return Inertia::render('instruments/submissions', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
            ],
            'filters' => [
                'status' => $statusFilter,
            ],
            'submissions' => $submissions,
            'can_audit' => $role?->canAudit() ?? false,
        ]);
    }

    public function show(Request $request, Instrument $instrument, Submission $submission): Response
    {
        Gate::authorize('view', $submission);
        abort_unless($submission->instrument_id === $instrument->id, 404);

        $submission->load(['instrumentVersion', 'respondentToken', 'files']);

        /** @var User $user */
        $user = $request->user();
        $role = $user->roleInWorkspace($instrument->workspace);

        $files = $submission->files->map(fn (SubmissionFile $f): array => [
            'id' => $f->id,
            'variable_code' => $f->variable_code,
            'original_name' => $f->original_name,
            'mime_type' => $f->mime_type,
            'size_bytes' => $f->size_bytes,
            'download_url' => $this->fileService->temporaryDownloadUrl($f, 10),
        ]);

        return Inertia::render('instruments/submission-detail', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
            ],
            'submission' => [
                'id' => $submission->id,
                'status' => $submission->status->value,
                'version_number' => $submission->instrumentVersion !== null ? $submission->instrumentVersion->version_number : null,
                'wave' => $submission->respondentToken !== null ? $submission->respondentToken->wave : null,
                'subject_hash' => $submission->respondentToken !== null ? $submission->respondentToken->subject_hash : null,
                'started_at' => $submission->started_at?->toISOString(),
                'completed_at' => $submission->completed_at?->toISOString(),
                'answers_raw' => $submission->answers_raw,
                'answers_coded' => $submission->answers_coded,
                'computed_scores' => $submission->computed_scores,
                'telemetry' => $submission->telemetry,
                'files' => $files,
            ],
            'can_audit' => $role?->canAudit() ?? false,
        ]);
    }
}
