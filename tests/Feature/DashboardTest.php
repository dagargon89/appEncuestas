<?php

namespace Tests\Feature;

use App\Enums\InstrumentStatus;
use App\Enums\SubmissionStatus;
use App\Enums\WorkspaceRole;
use App\Models\Instrument;
use App\Models\InstrumentVersion;
use App\Models\Submission;
use App\Models\User;
use App\Models\WebhookDelivery;
use App\Models\WebhookEndpoint;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_authenticated_users_can_visit_the_dashboard(): void
    {
        $this->actingAs(User::factory()->create());

        $this->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard', false)
                ->where('kpis.workspaces_count', 0)
                ->where('kpis.instruments_total', 0)
                ->has('daily_activity', 14)
            );
    }

    public function test_dashboard_aggregates_only_user_workspaces_and_supports_filtering(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $workspaceA = Workspace::factory()->create(['name' => 'Laboratorio A']);
        $workspaceB = Workspace::factory()->create(['name' => 'Clínica B']);
        $foreignWorkspace = Workspace::factory()->create(['name' => 'Espacio Ajeno']);

        $workspaceA->users()->attach($user->id, ['role' => WorkspaceRole::Owner->value]);
        $workspaceB->users()->attach($user->id, ['role' => WorkspaceRole::Analyst->value]);
        $foreignWorkspace->users()->attach($otherUser->id, ['role' => WorkspaceRole::Owner->value]);

        $publishedA = Instrument::factory()->create([
            'workspace_id' => $workspaceA->id,
            'title' => 'Encuesta Burnout',
            'status' => InstrumentStatus::Published,
        ]);

        $versionA = InstrumentVersion::query()->create([
            'instrument_id' => $publishedA->id,
            'version_number' => 1,
            'schema_snapshot' => ['blocks' => []],
            'codebook_snapshot' => [],
            'published_at' => now()->subDays(2),
        ]);

        Instrument::factory()->create([
            'workspace_id' => $workspaceB->id,
            'title' => 'Borrador Clima',
            'status' => InstrumentStatus::Draft,
        ]);

        Instrument::factory()->create([
            'workspace_id' => $foreignWorkspace->id,
            'title' => 'Encuesta Secreta',
            'status' => InstrumentStatus::Published,
        ]);

        Submission::query()->create([
            'instrument_id' => $publishedA->id,
            'instrument_version_id' => $versionA->id,
            'session_token' => Str::random(32),
            'status' => SubmissionStatus::Completed,
            'answers_raw' => [],
            'answers_coded' => [],
            'computed_scores' => [],
            'telemetry' => [],
            'started_at' => now()->subDay(),
            'completed_at' => now()->subDay(),
        ]);

        Submission::query()->create([
            'instrument_id' => $publishedA->id,
            'instrument_version_id' => $versionA->id,
            'session_token' => Str::random(32),
            'status' => SubmissionStatus::InProgress,
            'answers_raw' => [],
            'answers_coded' => [],
            'computed_scores' => [],
            'telemetry' => [],
            'started_at' => now(),
        ]);

        $endpoint = WebhookEndpoint::query()->create([
            'instrument_id' => $publishedA->id,
            'url' => 'https://example.test/webhook',
            'secret_key' => 'secret-token',
            'events' => ['submission.completed'],
            'is_active' => true,
        ]);

        WebhookDelivery::query()->create([
            'webhook_endpoint_id' => $endpoint->id,
            'event_type' => 'submission.completed',
            'payload' => ['ok' => false],
            'response_status' => 500,
            'attempts' => 1,
            'created_at' => now(),
        ]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard', false)
                ->where('kpis.workspaces_count', 2)
                ->where('kpis.instruments_total', 2)
                ->where('kpis.instruments_published', 1)
                ->where('kpis.instruments_draft', 1)
                ->where('kpis.submissions_total', 2)
                ->where('kpis.submissions_completed', 1)
                ->where('kpis.completion_rate', 50)
                ->where('alerts.failed_webhooks_count', 1)
                ->has('alerts.draft_instruments', 1)
                ->has('recent_instruments', 2)
                ->has('recent_submissions', 2)
            );

        $this->actingAs($user)
            ->get('/dashboard?workspace='.$workspaceA->id)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('selected_workspace_id', $workspaceA->id)
                ->where('kpis.instruments_total', 1)
                ->where('kpis.instruments_draft', 0)
                ->has('recent_instruments', 1)
            );
    }
}
