<?php

use App\Enums\WorkspaceRole;
use App\Jobs\GenerateAnswerEmbeddingJob;
use App\Models\Instrument;
use App\Models\SubmissionAnswerEmbedding;
use App\Models\User;
use App\Models\Workspace;
use App\Services\InstrumentPublisherService;
use Illuminate\Support\Str;

function setupAiOpenTextInstrument(): array
{
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create();
    $workspace->users()->attach($user->id, ['role' => WorkspaceRole::Owner->value]);

    $openBlockId = Str::uuid()->toString();

    $instrument = Instrument::factory()->for($workspace)->create([
        'draft_schema' => [
            'schema_version' => '1.0',
            'meta' => [],
            'dimensions' => [],
            'variables' => [],
            'blocks' => [
                [
                    'block_id' => $openBlockId,
                    'type' => 'question_long_text',
                    'label' => '¿Qué factores afectan más tu bienestar laboral?',
                    'variable_code' => 'COMENTARIO_ABIERTA',
                ],
            ],
            'logic' => [],
        ],
    ]);

    app(InstrumentPublisherService::class)->publish($instrument);
    $instrument->refresh();

    return [$user, $instrument, $openBlockId];
}

it('genera repregunta dinámica adaptativa con LLM y aplica caché/límite de 1 por bloque', function () {
    [, $instrument, $openBlockId] = setupAiOpenTextInstrument();

    $session = $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
    ])->assertCreated()->json();

    // Primer llamado -> genera repregunta (201)
    $first = $this->postJson(route('api.public.submissions.followup', $session['session_token']), [
        'block_id' => $openBlockId,
        'answer_text' => 'Las reuniones excesivas sin agenda me impiden concentrarme en tareas profundas.',
    ])->assertCreated()->json();

    expect($first['followup_question'])->toBeString()->not->toBeEmpty()
        ->and($first['followup_variable_code'])->toBe('COMENTARIO_ABIERTA_FOLLOWUP')
        ->and($first['cached'])->toBeFalse();

    // Segundo llamado sobre el mismo bloque -> devuelve la misma pregunta en caché (200) sin gastar otra llamada
    $second = $this->postJson(route('api.public.submissions.followup', $session['session_token']), [
        'block_id' => $openBlockId,
        'answer_text' => 'Otro texto distinto para intentar forzar una segunda repregunta.',
    ])->assertOk()->json();

    expect($second['followup_question'])->toBe($first['followup_question'])
        ->and($second['cached'])->toBeTrue();
});

it('genera embeddings en pgvector (vector 768) y agrupa respuestas abiertas en clusters semánticos', function () {
    [$user, $instrument] = setupAiOpenTextInstrument();

    $texts = [
        'Las reuniones largas y frecuentes interrumpen mi trabajo y bajan mi productividad diaria.',
        'Demasiadas reuniones innecesarias cada semana reducen mi concentración y tiempo efectivo.',
        'El ruido constante en la oficina abierta y la mala iluminación me provocan dolor de cabeza.',
        'La iluminación deficiente y el ruido ambiental de la oficina dificultan concentrarme.',
    ];

    foreach ($texts as $text) {
        $session = $this->postJson(route('api.public.submissions.store'), [
            'slug' => $instrument->slug,
        ])->assertCreated()->json();

        $this->postJson(route('api.public.submissions.complete', $session['session_token']), [
            'answers_raw' => ['COMENTARIO_ABIERTA' => $text],
        ])->assertOk();

        GenerateAnswerEmbeddingJob::dispatchSync($session['submission_id']);
    }

    expect(SubmissionAnswerEmbedding::where('instrument_id', $instrument->id)->count())->toBe(4);

    $response = $this->actingAs($user)
        ->postJson(route('instruments.analytics.cluster', $instrument), [
            'variable_code' => 'COMENTARIO_ABIERTA',
            'k' => 2,
        ])
        ->assertOk()
        ->json();

    expect($response['clusters'])->toHaveCount(2);
    $totalGrouped = array_sum(array_column($response['clusters'], 'count'));
    expect($totalGrouped)->toBe(4);

    // Todos los registros quedaron etiquetados en PostgreSQL
    expect(
        SubmissionAnswerEmbedding::where('instrument_id', $instrument->id)
            ->whereNotNull('cluster_id')
            ->whereNotNull('cluster_label')
            ->count()
    )->toBe(4);
});
