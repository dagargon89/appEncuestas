<?php

namespace App\Jobs;

use App\Models\Submission;
use App\Models\SubmissionAnswer;
use App\Models\WebhookEndpoint;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class ProcessSubmissionJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 60, 300];

    public function __construct(
        public readonly string $submissionId,
    ) {}

    public function handle(): void
    {
        /** @var Submission|null $submission */
        $submission = Submission::with('instrumentVersion')->find($this->submissionId);
        if (! $submission || ! $submission->instrumentVersion) {
            return;
        }

        $codebook = $submission->instrumentVersion->codebook_snapshot;
        /** @var array<string, array<string, mixed>> $metaByVar */
        $metaByVar = [];
        foreach (is_array($codebook['variables'] ?? null) ? $codebook['variables'] : [] as $varDef) {
            if (is_array($varDef) && is_string($varDef['variable_code'] ?? null)) {
                $metaByVar[$varDef['variable_code']] = $varDef;
            }
        }

        /** @var array<string, mixed> $telemetry */
        $telemetry = $submission->telemetry;
        /** @var array<string, mixed> $latencies */
        $latencies = is_array($telemetry['block_latencies_ms'] ?? null) ? $telemetry['block_latencies_ms'] : [];

        $now = now();
        $rows = [];

        foreach ($submission->answers_coded as $varCode => $value) {
            $meta = $metaByVar[$varCode] ?? [];
            $blockId = is_string($meta['block_id'] ?? null) ? $meta['block_id'] : null;
            $dimensionCode = is_string($meta['dimension_code'] ?? null) && $meta['dimension_code'] !== ''
                ? $meta['dimension_code']
                : null;

            $numericValue = null;
            $textValue = null;

            if (is_int($value) || is_float($value)) {
                $numericValue = (float) $value;
            } elseif (is_array($value)) {
                $textValue = json_encode($value, JSON_UNESCAPED_UNICODE);
            } elseif ($value !== null) {
                $textValue = (string) $value;
            }

            $latencyMs = ($blockId !== null && is_numeric($latencies[$blockId] ?? null))
                ? (int) $latencies[$blockId]
                : null;

            $rows[] = [
                'instrument_id' => $submission->instrument_id,
                'submission_id' => $submission->id,
                'variable_code' => (string) $varCode,
                'dimension_code' => $dimensionCode,
                'numeric_value' => $numericValue,
                'text_value' => $textValue,
                'latency_ms' => $latencyMs,
                'created_at' => $now,
            ];
        }

        DB::transaction(function () use ($submission, $rows): void {
            SubmissionAnswer::where('submission_id', $submission->id)->delete();
            if (count($rows) > 0) {
                SubmissionAnswer::insert($rows);
            }
        });

        $endpoints = WebhookEndpoint::where('instrument_id', $submission->instrument_id)
            ->where('is_active', true)
            ->get();

        foreach ($endpoints as $endpoint) {
            if (in_array('submission.completed', $endpoint->events, true)) {
                DispatchWebhookJob::dispatch($endpoint->id, $submission->id, 'submission.completed');
            }
        }
    }
}
