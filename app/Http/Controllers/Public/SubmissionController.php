<?php

namespace App\Http\Controllers\Public;

use App\Enums\InstrumentStatus;
use App\Enums\SubmissionStatus;
use App\Http\Controllers\Controller;
use App\Jobs\ProcessSubmissionJob;
use App\Models\Instrument;
use App\Models\RespondentToken;
use App\Models\Submission;
use App\Services\QualityFlagService;
use App\Services\ScoringEngineService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SubmissionController extends Controller
{
    public function __construct(
        private readonly ScoringEngineService $scoringEngine,
        private readonly QualityFlagService $qualityFlags,
    ) {}

    public function store(Request $request): JsonResponse
    {
        /** @var array{slug: string, token?: string|null} $validated */
        $validated = $request->validate([
            'slug' => ['required', 'string'],
            'token' => ['nullable', 'string', 'max:64'],
        ]);

        $instrument = Instrument::with('activeVersion')
            ->where('slug', $validated['slug'])
            ->where('status', InstrumentStatus::Published->value)
            ->first();

        if (! $instrument || ! $instrument->activeVersion) {
            return response()->json(['message' => 'Instrumento no encontrado o no publicado.'], 404);
        }

        $requireToken = (bool) ($instrument->settings['require_token'] ?? false);
        $tokenCode = trim((string) ($validated['token'] ?? ''));

        $tokenRecord = null;
        if ($requireToken || $tokenCode !== '') {
            if ($tokenCode === '') {
                return response()->json(['message' => 'Se requiere un token de acceso válido.'], 403);
            }

            /** @var RespondentToken|null $tokenRecord */
            $tokenRecord = $instrument->respondentTokens()
                ->where('token_code', $tokenCode)
                ->first();

            if (! $tokenRecord) {
                return response()->json(['message' => 'Token de acceso inválido.'], 403);
            }

            if ($tokenRecord->expires_at !== null && $tokenRecord->expires_at->isPast()) {
                return response()->json(['message' => 'El token de acceso ha expirado.'], 410);
            }
        }

        $submission = DB::transaction(function () use ($instrument, $tokenRecord): ?Submission {
            if ($tokenRecord !== null) {
                $updated = RespondentToken::where('id', $tokenRecord->id)
                    ->whereColumn('uses_count', '<', 'max_uses')
                    ->increment('uses_count');

                if ($updated === 0) {
                    return null;
                }
            }

            return Submission::create([
                'instrument_id' => $instrument->id,
                'instrument_version_id' => $instrument->active_version_id,
                'token_id' => $tokenRecord?->id,
                'session_token' => Str::random(64),
                'status' => SubmissionStatus::InProgress,
                'answers_raw' => $tokenRecord ? $tokenRecord->prefill_data : [],
                'answers_coded' => [],
                'computed_scores' => [],
                'telemetry' => [
                    'total_duration_ms' => 0,
                    'block_latencies_ms' => [],
                    'quality_flags' => [],
                ],
                'started_at' => now(),
            ]);
        });

        if (! $submission) {
            return response()->json(['message' => 'El token ya alcanzó el máximo de usos permitidos.'], 410);
        }

        return response()->json([
            'submission_id' => $submission->id,
            'session_token' => $submission->session_token,
            'status' => $submission->status->value,
            'answers_raw' => $submission->answers_raw,
            'telemetry' => $submission->telemetry,
        ], 201);
    }

    public function show(string $sessionToken): JsonResponse
    {
        $submission = Submission::where('session_token', $sessionToken)->first();
        if (! $submission) {
            return response()->json(['message' => 'Sesión no encontrada.'], 404);
        }

        return response()->json([
            'submission_id' => $submission->id,
            'session_token' => $submission->session_token,
            'status' => $submission->status->value,
            'answers_raw' => $submission->answers_raw,
            'telemetry' => $submission->telemetry,
        ]);
    }

    public function update(Request $request, string $sessionToken): JsonResponse
    {
        $submission = Submission::where('session_token', $sessionToken)->first();
        if (! $submission) {
            return response()->json(['message' => 'Sesión no encontrada.'], 404);
        }

        if ($submission->status === SubmissionStatus::Completed) {
            return response()->json(['message' => 'Esta sesión ya fue finalizada.'], 409);
        }

        /** @var array{answers_raw?: array<string, mixed>, telemetry?: array<string, mixed>} $validated */
        $validated = $request->validate([
            'answers_raw' => ['sometimes', 'array'],
            'telemetry' => ['sometimes', 'array'],
        ]);

        $answersRaw = array_key_exists('answers_raw', $validated)
            ? $validated['answers_raw']
            : $submission->answers_raw;

        $telemetry = $this->mergeTelemetry($submission->telemetry, $validated['telemetry'] ?? []);

        $submission->update([
            'answers_raw' => $answersRaw,
            'telemetry' => $telemetry,
        ]);

        return response()->json([
            'submission_id' => $submission->id,
            'status' => $submission->status->value,
            'answers_raw' => $submission->answers_raw,
            'telemetry' => $submission->telemetry,
        ]);
    }

    public function complete(Request $request, string $sessionToken): JsonResponse
    {
        $submission = Submission::with(['instrument', 'instrumentVersion'])
            ->where('session_token', $sessionToken)
            ->first();

        if (! $submission || ! $submission->instrumentVersion) {
            return response()->json(['message' => 'Sesión no encontrada.'], 404);
        }

        if ($submission->status === SubmissionStatus::Completed) {
            return response()->json([
                'submission_id' => $submission->id,
                'status' => $submission->status->value,
                'answers_coded' => $submission->answers_coded,
                'computed_scores' => $submission->computed_scores,
                'quality_flags' => $submission->telemetry['quality_flags'] ?? [],
            ]);
        }

        /** @var array{answers_raw?: array<string, mixed>, telemetry?: array<string, mixed>} $validated */
        $validated = $request->validate([
            'answers_raw' => ['sometimes', 'array'],
            'telemetry' => ['sometimes', 'array'],
        ]);

        $answersRaw = array_key_exists('answers_raw', $validated)
            ? $validated['answers_raw']
            : $submission->answers_raw;

        $telemetry = $this->mergeTelemetry($submission->telemetry, $validated['telemetry'] ?? []);
        $clearOnHide = (bool) ($submission->instrument->settings['clear_value_on_hide'] ?? true);

        $evaluation = $this->scoringEngine->evaluate(
            $submission->instrumentVersion->schema_snapshot,
            $answersRaw,
            $clearOnHide,
        );

        $flags = $this->qualityFlags->evaluate(
            $submission->instrumentVersion->schema_snapshot,
            $evaluation['answers_coded'],
            $telemetry,
        );
        $telemetry['quality_flags'] = $flags;

        $submission->update([
            'status' => SubmissionStatus::Completed,
            'answers_raw' => $evaluation['effective_answers_raw'],
            'answers_coded' => $evaluation['answers_coded'],
            'computed_scores' => $evaluation['computed_scores'],
            'telemetry' => $telemetry,
            'completed_at' => now(),
        ]);

        ProcessSubmissionJob::dispatch($submission->id);

        return response()->json([
            'submission_id' => $submission->id,
            'status' => $submission->status->value,
            'answers_coded' => $submission->answers_coded,
            'computed_scores' => $submission->computed_scores,
            'quality_flags' => $flags,
        ]);
    }

    /**
     * @param  array<string, mixed>  $existing
     * @param  array<string, mixed>  $incoming
     * @return array<string, mixed>
     */
    private function mergeTelemetry(array $existing, array $incoming): array
    {
        $existingLatencies = is_array($existing['block_latencies_ms'] ?? null)
            ? $existing['block_latencies_ms']
            : [];
        $incomingLatencies = is_array($incoming['block_latencies_ms'] ?? null)
            ? $incoming['block_latencies_ms']
            : [];

        foreach ($incomingLatencies as $blockId => $ms) {
            if (! is_numeric($ms)) {
                continue;
            }
            $prev = is_numeric($existingLatencies[$blockId] ?? null) ? (int) $existingLatencies[$blockId] : 0;
            $existingLatencies[$blockId] = $prev + max(0, (int) $ms);
        }

        $totalDuration = array_sum(array_map('intval', $existingLatencies));
        if (is_numeric($incoming['total_duration_ms'] ?? null)) {
            $totalDuration = max($totalDuration, (int) $incoming['total_duration_ms']);
        }

        return [
            'total_duration_ms' => $totalDuration,
            'block_latencies_ms' => $existingLatencies,
            'quality_flags' => is_array($existing['quality_flags'] ?? null) ? $existing['quality_flags'] : [],
        ];
    }
}
