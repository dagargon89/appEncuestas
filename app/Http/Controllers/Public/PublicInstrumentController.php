<?php

namespace App\Http\Controllers\Public;

use App\Enums\InstrumentStatus;
use App\Http\Controllers\Controller;
use App\Models\Instrument;
use App\Models\RespondentToken;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PublicInstrumentController extends Controller
{
    public function show(Request $request, string $slug): JsonResponse
    {
        $resolved = $this->resolveInstrumentAndToken($request, $slug);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        return response()->json($resolved);
    }

    public function render(Request $request, string $slug): Response
    {
        $resolved = $this->resolveInstrumentAndToken($request, $slug);

        if ($resolved instanceof JsonResponse) {
            /** @var array{message?: string} $data */
            $data = $resolved->getData(true);

            return Inertia::render('public/form-runner', [
                'error' => $data['message'] ?? 'Instrumento no disponible.',
                'instrument' => null,
                'prefill' => [],
            ]);
        }

        return Inertia::render('public/form-runner', [
            'error' => null,
            'instrument' => $resolved,
            'prefill' => $resolved['prefill_data'] ?? [],
        ]);
    }

    /**
     * @return array<string, mixed>|JsonResponse
     */
    private function resolveInstrumentAndToken(Request $request, string $slug): array|JsonResponse
    {
        $instrument = Instrument::with('activeVersion')
            ->where('slug', $slug)
            ->where('status', InstrumentStatus::Published->value)
            ->first();

        if (! $instrument || ! $instrument->activeVersion) {
            return response()->json(['message' => 'Instrumento no encontrado o no publicado.'], 404);
        }

        $requireToken = (bool) ($instrument->settings['require_token'] ?? false);
        $tokenCode = trim((string) ($request->query('t') ?? $request->query('token') ?? ''));
        $prefillData = [];

        if ($requireToken || $tokenCode !== '') {
            if ($tokenCode === '') {
                return response()->json(['message' => 'Se requiere un token de acceso válido.'], 403);
            }

            /** @var RespondentToken|null $token */
            $token = $instrument->respondentTokens()
                ->where('token_code', $tokenCode)
                ->first();

            if (! $token) {
                return response()->json(['message' => 'Token de acceso inválido.'], 403);
            }

            if ($token->expires_at !== null && $token->expires_at->isPast()) {
                return response()->json(['message' => 'El token de acceso ha expirado.'], 410);
            }

            if ($token->uses_count >= $token->max_uses) {
                return response()->json(['message' => 'El token ya alcanzó el máximo de usos permitidos.'], 410);
            }

            $prefillData = $token->prefill_data;
        }

        return [
            'id' => $instrument->id,
            'slug' => $instrument->slug,
            'title' => $instrument->title,
            'description' => $instrument->description,
            'version_id' => $instrument->activeVersion->id,
            'version_number' => $instrument->activeVersion->version_number,
            'schema_snapshot' => $instrument->activeVersion->schema_snapshot,
            'theme_config' => $instrument->theme_config,
            'settings' => [
                'allow_partial_save' => (bool) ($instrument->settings['allow_partial_save'] ?? true),
                'clear_value_on_hide' => (bool) ($instrument->settings['clear_value_on_hide'] ?? true),
                'require_token' => $requireToken,
            ],
            'prefill_data' => $prefillData,
        ];
    }
}
