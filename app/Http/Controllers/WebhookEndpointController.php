<?php

namespace App\Http\Controllers;

use App\Jobs\DispatchWebhookJob;
use App\Models\Instrument;
use App\Models\WebhookDelivery;
use App\Models\WebhookEndpoint;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class WebhookEndpointController extends Controller
{
    public function index(Instrument $instrument): Response
    {
        Gate::authorize('manageIntegrations', $instrument);

        $endpoints = $instrument->webhookEndpoints()
            ->with(['deliveries' => fn ($q) => $q->latest('created_at')->limit(10)])
            ->latest('created_at')
            ->get()
            ->map(fn (WebhookEndpoint $ep): array => [
                'id' => $ep->id,
                'url' => $ep->url,
                'events' => $ep->events,
                'is_active' => $ep->is_active,
                'created_at' => $ep->created_at?->toISOString(),
                'deliveries' => $ep->deliveries->map(fn (WebhookDelivery $d): array => [
                    'id' => $d->id,
                    'submission_id' => $d->submission_id,
                    'event_type' => $d->event_type,
                    'response_status' => $d->response_status,
                    'attempts' => $d->attempts,
                    'delivered_at' => $d->delivered_at?->toISOString(),
                    'created_at' => $d->created_at?->toISOString(),
                ]),
            ]);

        return Inertia::render('instruments/webhooks', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
            ],
            'endpoints' => $endpoints,
            'new_secret' => session('webhook_new_secret'),
        ]);
    }

    public function store(Request $request, Instrument $instrument): RedirectResponse
    {
        Gate::authorize('manageIntegrations', $instrument);

        /** @var array{url: string} $validated */
        $validated = $request->validate([
            'url' => ['required', 'url', 'max:500'],
        ]);

        $secret = Str::random(64);

        WebhookEndpoint::create([
            'instrument_id' => $instrument->id,
            'url' => $validated['url'],
            'secret_key' => $secret,
            'events' => ['submission.completed'],
            'is_active' => true,
            'created_at' => now(),
        ]);

        return back()->with('webhook_new_secret', $secret);
    }

    public function toggle(Instrument $instrument, WebhookEndpoint $webhookEndpoint): RedirectResponse
    {
        Gate::authorize('manageIntegrations', $instrument);
        abort_unless($webhookEndpoint->instrument_id === $instrument->id, 404);

        $webhookEndpoint->update(['is_active' => ! $webhookEndpoint->is_active]);

        return back();
    }

    public function destroy(Instrument $instrument, WebhookEndpoint $webhookEndpoint): RedirectResponse
    {
        Gate::authorize('manageIntegrations', $instrument);
        abort_unless($webhookEndpoint->instrument_id === $instrument->id, 404);

        $webhookEndpoint->delete();

        return back();
    }

    public function retryDelivery(Instrument $instrument, WebhookDelivery $webhookDelivery): RedirectResponse
    {
        Gate::authorize('manageIntegrations', $instrument);

        $endpoint = $webhookDelivery->endpoint;
        abort_unless($endpoint !== null && $endpoint->instrument_id === $instrument->id, 404);

        if ($webhookDelivery->submission_id !== null) {
            DispatchWebhookJob::dispatch($endpoint->id, $webhookDelivery->submission_id, $webhookDelivery->event_type);
        }

        return back();
    }
}
