<?php

namespace App\Http\Controllers;

use App\Models\Instrument;
use App\Models\RespondentToken;
use App\Services\RespondentTokenService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RespondentTokenController extends Controller
{
    public function __construct(
        private readonly RespondentTokenService $tokenService,
    ) {}

    public function index(Instrument $instrument): Response
    {
        Gate::authorize('manageIntegrations', $instrument);

        $tokens = $instrument->respondentTokens()
            ->latest('created_at')
            ->limit(200)
            ->get()
            ->map(fn (RespondentToken $t): array => [
                'id' => $t->id,
                'token_code' => $t->token_code,
                'subject_hash' => $t->subject_hash,
                'wave' => $t->wave,
                'max_uses' => $t->max_uses,
                'uses_count' => $t->uses_count,
                'expires_at' => $t->expires_at?->toISOString(),
                'url' => route('public.instruments.render', ['slug' => $instrument->slug, 't' => $t->token_code]),
            ]);

        return Inertia::render('instruments/tokens', [
            'workspace' => [
                'id' => $instrument->workspace->id,
                'name' => $instrument->workspace->name,
            ],
            'instrument' => [
                'id' => $instrument->id,
                'title' => $instrument->title,
                'slug' => $instrument->slug,
                'require_token' => (bool) ($instrument->settings['require_token'] ?? false),
            ],
            'tokens' => $tokens,
        ]);
    }

    public function store(Request $request, Instrument $instrument): RedirectResponse
    {
        Gate::authorize('manageIntegrations', $instrument);

        /** @var array{count?: int, wave?: string|null, max_uses?: int, expires_at?: string|null, subjects_text?: string|null} $validated */
        $validated = $request->validate([
            'count' => ['nullable', 'integer', 'min:1', 'max:500'],
            'wave' => ['nullable', 'string', 'max:50'],
            'max_uses' => ['nullable', 'integer', 'min:1', 'max:100'],
            'expires_at' => ['nullable', 'date'],
            'subjects_text' => ['nullable', 'string', 'max:50000'],
        ]);

        $subjects = [];
        if (isset($validated['subjects_text']) && trim($validated['subjects_text']) !== '') {
            $subjects = preg_split('/\r\n|\r|\n/', $validated['subjects_text']) ?: [];
        }

        $this->tokenService->generateBatch(
            instrument: $instrument,
            count: (int) ($validated['count'] ?? 10),
            wave: $validated['wave'] ?? null,
            maxUses: (int) ($validated['max_uses'] ?? 1),
            expiresAt: isset($validated['expires_at']) ? Carbon::parse($validated['expires_at']) : null,
            externalSubjects: $subjects,
        );

        return back();
    }

    public function toggleRequireToken(Request $request, Instrument $instrument): RedirectResponse
    {
        Gate::authorize('manageIntegrations', $instrument);

        /** @var array{require_token: bool} $validated */
        $validated = $request->validate([
            'require_token' => ['required', 'boolean'],
        ]);

        $settings = $instrument->settings;
        $settings['require_token'] = $validated['require_token'];
        $instrument->update(['settings' => $settings]);

        return back();
    }

    public function exportCsv(Instrument $instrument): StreamedResponse
    {
        Gate::authorize('manageIntegrations', $instrument);

        $filename = "tokens-{$instrument->slug}.csv";

        return response()->streamDownload(function () use ($instrument): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fputcsv($out, ['token_code', 'wave', 'subject_hash', 'max_uses', 'uses_count', 'expires_at', 'url']);
            foreach ($instrument->respondentTokens()->orderBy('created_at')->cursor() as $token) {
                fputcsv($out, [
                    $token->token_code,
                    $token->wave ?? '',
                    $token->subject_hash ?? '',
                    $token->max_uses,
                    $token->uses_count,
                    $token->expires_at?->toISOString() ?? '',
                    route('public.instruments.render', ['slug' => $instrument->slug, 't' => $token->token_code]),
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
