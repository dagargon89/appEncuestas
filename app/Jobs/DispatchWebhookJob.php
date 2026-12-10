<?php

namespace App\Jobs;

use App\Models\Submission;
use App\Models\WebhookDelivery;
use App\Models\WebhookEndpoint;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;

class DispatchWebhookJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 60, 300];

    public function __construct(
        public readonly string $webhookEndpointId,
        public readonly string $submissionId,
        public readonly string $eventType = 'submission.completed',
    ) {}

    public function handle(): void
    {
        /** @var WebhookEndpoint|null $endpoint */
        $endpoint = WebhookEndpoint::find($this->webhookEndpointId);
        /** @var Submission|null $submission */
        $submission = Submission::with('instrumentVersion')->find($this->submissionId);

        if (! $endpoint || ! $endpoint->is_active || ! $submission) {
            return;
        }

        $payload = [
            'event' => $this->eventType,
            'instrument_id' => $submission->instrument_id,
            'version_number' => $submission->instrumentVersion !== null ? $submission->instrumentVersion->version_number : 1,
            'submission_id' => $submission->id,
            'completed_at' => $submission->completed_at?->toISOString() ?? now()->toISOString(),
            'answers_coded' => $submission->answers_coded,
            'computed_scores' => $submission->computed_scores,
            'quality_flags' => is_array($submission->telemetry['quality_flags'] ?? null)
                ? $submission->telemetry['quality_flags']
                : [],
        ];

        $rawBody = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        $signature = 'sha256='.hash_hmac('sha256', $rawBody, (string) $endpoint->secret_key);

        $delivery = WebhookDelivery::firstOrNew([
            'webhook_endpoint_id' => $endpoint->id,
            'submission_id' => $submission->id,
            'event_type' => $this->eventType,
        ]);

        $delivery->payload = $payload;
        $delivery->attempts = ($delivery->attempts ?? 0) + 1;
        if (! $delivery->exists) {
            $delivery->created_at = now();
        }

        try {
            $response = Http::timeout(10)
                ->withHeaders([
                    'Content-Type' => 'application/json',
                    'X-Webhook-Signature' => $signature,
                    'X-Webhook-Event' => $this->eventType,
                ])
                ->withBody($rawBody, 'application/json')
                ->post($endpoint->url);

            $delivery->response_status = $response->status();
            $delivery->response_body = mb_substr($response->body(), 0, 2000);

            if ($response->successful()) {
                $delivery->delivered_at = now();
                $delivery->save();

                return;
            }

            $delivery->save();
            throw new RuntimeException("Webhook returned HTTP {$response->status()}");
        } catch (Throwable $e) {
            if (! $delivery->exists || $delivery->isDirty()) {
                $delivery->response_body = mb_substr($e->getMessage(), 0, 2000);
                $delivery->save();
            }
            throw $e;
        }
    }
}
