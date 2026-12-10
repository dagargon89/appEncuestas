<?php

namespace App\Http\Controllers;

use App\Enums\AccountStatus;
use App\Enums\InstrumentStatus;
use App\Enums\SubmissionStatus;
use App\Enums\WorkspaceRole;
use App\Models\Instrument;
use App\Models\Submission;
use App\Models\User;
use App\Models\WebhookDelivery;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $userWorkspaces = $user->workspaces()
            ->withCount(['instruments', 'users'])
            ->orderBy('name')
            ->get();

        $allowedWorkspaceIds = $userWorkspaces->pluck('id')->all();

        $requestedWorkspaceId = $request->query('workspace');
        $selectedWorkspaceId = is_string($requestedWorkspaceId) && in_array($requestedWorkspaceId, $allowedWorkspaceIds, true)
            ? $requestedWorkspaceId
            : null;

        /** @var list<string> $scopedWorkspaceIds */
        $scopedWorkspaceIds = $selectedWorkspaceId !== null
            ? [$selectedWorkspaceId]
            : $allowedWorkspaceIds;

        $roleMap = $userWorkspaces->mapWithKeys(function (Workspace $workspace): array {
            /** @var Pivot|null $pivot */
            $pivot = $workspace->getRelation('pivot');
            $roleValue = $pivot?->getAttribute('role');
            $role = is_string($roleValue) ? WorkspaceRole::tryFrom($roleValue) : null;

            return [$workspace->id => $role];
        });

        $workspacesPayload = $userWorkspaces->map(function (Workspace $workspace) use ($roleMap): array {
            /** @var WorkspaceRole|null $role */
            $role = $roleMap->get($workspace->id);

            return [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'slug' => $workspace->slug,
                'role' => $role instanceof WorkspaceRole ? $role->value : 'analyst',
                'role_label' => $role instanceof WorkspaceRole ? $role->label() : 'Analista',
                'instruments_count' => (int) $workspace->getAttribute('instruments_count'),
                'users_count' => (int) $workspace->getAttribute('users_count'),
            ];
        })->values()->all();

        $pendingUsersCount = $user->isAdmin()
            ? User::query()->where('account_status', AccountStatus::Pending)->count()
            : 0;

        if ($scopedWorkspaceIds === []) {
            return Inertia::render('dashboard', [
                'selected_workspace_id' => $selectedWorkspaceId,
                'workspaces' => $workspacesPayload,
                'kpis' => [
                    'workspaces_count' => $userWorkspaces->count(),
                    'instruments_total' => 0,
                    'instruments_published' => 0,
                    'instruments_draft' => 0,
                    'submissions_total' => 0,
                    'submissions_completed' => 0,
                    'completion_rate' => 0.0,
                    'submissions_last_7_days' => 0,
                ],
                'daily_activity' => $this->buildEmptyDailyActivity(),
                'alerts' => [
                    'pending_users_count' => $pendingUsersCount,
                    'failed_webhooks_count' => 0,
                    'failed_webhook_instruments' => [],
                    'draft_instruments' => [],
                ],
                'recent_instruments' => [],
                'recent_submissions' => [],
            ]);
        }

        $instrumentBaseQuery = Instrument::query()->whereIn('workspace_id', $scopedWorkspaceIds);

        $instrumentsTotal = (clone $instrumentBaseQuery)->count();
        $instrumentsPublished = (clone $instrumentBaseQuery)->where('status', InstrumentStatus::Published)->count();
        $instrumentsDraft = (clone $instrumentBaseQuery)->where('status', InstrumentStatus::Draft)->count();

        $instrumentIds = (clone $instrumentBaseQuery)->pluck('id')->all();

        $submissionsTotal = 0;
        $submissionsCompleted = 0;
        $submissionsLast7Days = 0;
        $dailyActivity = $this->buildEmptyDailyActivity();
        $failedWebhooksCount = 0;
        $failedWebhookInstruments = [];
        $recentSubmissionsPayload = [];

        if ($instrumentIds !== []) {
            $submissionsTotal = Submission::query()
                ->whereIn('instrument_id', $instrumentIds)
                ->count();

            $submissionsCompleted = Submission::query()
                ->whereIn('instrument_id', $instrumentIds)
                ->where('status', SubmissionStatus::Completed)
                ->count();

            $sevenDaysAgo = Carbon::now()->subDays(7);

            $submissionsLast7Days = Submission::query()
                ->whereIn('instrument_id', $instrumentIds)
                ->where('status', SubmissionStatus::Completed)
                ->where('completed_at', '>=', $sevenDaysAgo)
                ->count();

            $dailyActivity = $this->buildDailyActivity($instrumentIds);

            $failedDeliveries = WebhookDelivery::query()
                ->with(['endpoint.instrument:id,title'])
                ->whereHas('endpoint', function ($query) use ($instrumentIds): void {
                    $query->whereIn('instrument_id', $instrumentIds);
                })
                ->where('created_at', '>=', $sevenDaysAgo)
                ->where(function ($query): void {
                    $query->whereNull('response_status')
                        ->orWhere('response_status', '>=', 400);
                })
                ->get();

            $failedWebhooksCount = $failedDeliveries->count();

            $failedWebhookInstruments = $failedDeliveries
                ->groupBy(function (WebhookDelivery $delivery): string {
                    return $delivery->endpoint !== null ? $delivery->endpoint->instrument_id : '';
                })
                ->filter(fn (Collection $group, string $instrumentId): bool => $instrumentId !== '')
                ->map(function (Collection $group, string $instrumentId): array {
                    /** @var WebhookDelivery $first */
                    $first = $group->first();
                    $title = $first->endpoint !== null ? $first->endpoint->instrument->title : 'Instrumento';

                    return [
                        'instrument_id' => $instrumentId,
                        'instrument_title' => $title,
                        'failed_count' => $group->count(),
                    ];
                })
                ->sortByDesc('failed_count')
                ->take(3)
                ->values()
                ->all();

            $recentSubmissions = Submission::query()
                ->with('instrument:id,title')
                ->whereIn('instrument_id', $instrumentIds)
                ->orderByRaw('COALESCE(completed_at, started_at) DESC')
                ->limit(8)
                ->get();

            $recentSubmissionsPayload = $recentSubmissions->map(fn (Submission $submission): array => [
                'id' => $submission->id,
                'instrument_id' => $submission->instrument_id,
                'instrument_title' => $submission->instrument->title,
                'status' => $submission->status->value,
                'status_label' => $submission->status->label(),
                'started_at' => $submission->started_at?->toIso8601String(),
                'completed_at' => $submission->completed_at?->toIso8601String(),
            ])->values()->all();
        }

        $completionRate = $submissionsTotal > 0
            ? round(($submissionsCompleted / $submissionsTotal) * 100, 1)
            : 0.0;

        $recentInstruments = Instrument::query()
            ->with('workspace:id,name')
            ->withCount([
                'submissions',
                'submissions as completed_submissions_count' => function ($query): void {
                    $query->where('status', SubmissionStatus::Completed);
                },
            ])
            ->whereIn('workspace_id', $scopedWorkspaceIds)
            ->orderByDesc('updated_at')
            ->limit(6)
            ->get();

        $recentInstrumentsPayload = $recentInstruments->map(function (Instrument $instrument) use ($roleMap): array {
            /** @var WorkspaceRole|null $role */
            $role = $roleMap->get($instrument->workspace_id);

            return [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
                'status' => $instrument->status->value,
                'status_label' => $instrument->status->label(),
                'workspace_id' => $instrument->workspace_id,
                'workspace_name' => $instrument->workspace->name,
                'submissions_count' => (int) $instrument->getAttribute('submissions_count'),
                'completed_count' => (int) $instrument->getAttribute('completed_submissions_count'),
                'updated_at' => $instrument->updated_at?->toIso8601String(),
                'can_design' => $role?->canDesign() ?? false,
            ];
        })->values()->all();

        $draftInstrumentsPayload = Instrument::query()
            ->with('workspace:id,name')
            ->whereIn('workspace_id', $scopedWorkspaceIds)
            ->where('status', InstrumentStatus::Draft)
            ->orderByDesc('updated_at')
            ->limit(3)
            ->get()
            ->map(function (Instrument $instrument) use ($roleMap): array {
                /** @var WorkspaceRole|null $role */
                $role = $roleMap->get($instrument->workspace_id);

                return [
                    'id' => $instrument->id,
                    'title' => $instrument->title,
                    'workspace_name' => $instrument->workspace->name,
                    'can_design' => $role?->canDesign() ?? false,
                ];
            })
            ->values()
            ->all();

        return Inertia::render('dashboard', [
            'selected_workspace_id' => $selectedWorkspaceId,
            'workspaces' => $workspacesPayload,
            'kpis' => [
                'workspaces_count' => $userWorkspaces->count(),
                'instruments_total' => $instrumentsTotal,
                'instruments_published' => $instrumentsPublished,
                'instruments_draft' => $instrumentsDraft,
                'submissions_total' => $submissionsTotal,
                'submissions_completed' => $submissionsCompleted,
                'completion_rate' => $completionRate,
                'submissions_last_7_days' => $submissionsLast7Days,
            ],
            'daily_activity' => $dailyActivity,
            'alerts' => [
                'pending_users_count' => $pendingUsersCount,
                'failed_webhooks_count' => $failedWebhooksCount,
                'failed_webhook_instruments' => $failedWebhookInstruments,
                'draft_instruments' => $draftInstrumentsPayload,
            ],
            'recent_instruments' => $recentInstrumentsPayload,
            'recent_submissions' => $recentSubmissionsPayload,
        ]);
    }

    /**
     * @return list<array{date: string, label: string, started: int, completed: int}>
     */
    private function buildEmptyDailyActivity(): array
    {
        $days = [];
        $today = Carbon::today();

        for ($i = 13; $i >= 0; $i--) {
            $date = $today->copy()->subDays($i);
            $days[] = [
                'date' => $date->toDateString(),
                'label' => $date->format('d/m'),
                'started' => 0,
                'completed' => 0,
            ];
        }

        return $days;
    }

    /**
     * @param  list<string>  $instrumentIds
     * @return list<array{date: string, label: string, started: int, completed: int}>
     */
    private function buildDailyActivity(array $instrumentIds): array
    {
        $startDate = Carbon::today()->subDays(13)->startOfDay();

        $submissions = Submission::query()
            ->select(['status', 'started_at', 'completed_at'])
            ->whereIn('instrument_id', $instrumentIds)
            ->where(function ($query) use ($startDate): void {
                $query->where('started_at', '>=', $startDate)
                    ->orWhere('completed_at', '>=', $startDate);
            })
            ->get();

        $startedByDay = [];
        $completedByDay = [];

        foreach ($submissions as $submission) {
            if ($submission->started_at !== null && $submission->started_at->greaterThanOrEqualTo($startDate)) {
                $key = $submission->started_at->toDateString();
                $startedByDay[$key] = ($startedByDay[$key] ?? 0) + 1;
            }

            if (
                $submission->status === SubmissionStatus::Completed
                && $submission->completed_at !== null
                && $submission->completed_at->greaterThanOrEqualTo($startDate)
            ) {
                $key = $submission->completed_at->toDateString();
                $completedByDay[$key] = ($completedByDay[$key] ?? 0) + 1;
            }
        }

        $days = [];
        $today = Carbon::today();

        for ($i = 13; $i >= 0; $i--) {
            $date = $today->copy()->subDays($i);
            $key = $date->toDateString();
            $days[] = [
                'date' => $key,
                'label' => $date->format('d/m'),
                'started' => $startedByDay[$key] ?? 0,
                'completed' => $completedByDay[$key] ?? 0,
            ];
        }

        return $days;
    }
}
