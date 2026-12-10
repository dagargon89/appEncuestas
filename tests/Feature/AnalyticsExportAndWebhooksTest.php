<?php

use App\Enums\WorkspaceRole;
use App\Models\Instrument;
use App\Models\InstrumentEvent;
use App\Models\User;
use App\Models\WebhookDelivery;
use App\Models\WebhookEndpoint;
use App\Models\Workspace;
use App\Services\InstrumentPublisherService;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

function setupSprint5Instrument(): array
{
    $owner = User::factory()->create();
    $analyst = User::factory()->create();
    $workspace = Workspace::factory()->create();
    $workspace->users()->attach($owner->id, ['role' => WorkspaceRole::Owner->value]);
    $workspace->users()->attach($analyst->id, ['role' => WorkspaceRole::Analyst->value]);

    $instrument = Instrument::factory()->for($workspace)->create([
        'draft_schema' => [
            'schema_version' => '1.0',
            'meta' => [],
            'dimensions' => [
                ['code' => 'DIM_BURNOUT', 'name' => 'Burnout', 'description' => '', 'aggregation' => 'mean'],
            ],
            'variables' => [],
            'blocks' => [
                [
                    'block_id' => Str::uuid()->toString(),
                    'type' => 'question_likert',
                    'label' => 'Me siento agotado',
                    'variable_code' => 'ITEM_01',
                    'dimension_code' => 'DIM_BURNOUT',
                    'is_reversed' => false,
                    'options' => [
                        ['id' => '1', 'label' => 'Nunca', 'numeric_value' => 1],
                        ['id' => '5', 'label' => 'Siempre', 'numeric_value' => 5],
                    ],
                ],
                [
                    'block_id' => Str::uuid()->toString(),
                    'type' => 'question_likert',
                    'label' => 'Me siento con energía',
                    'variable_code' => 'ITEM_02_INV',
                    'dimension_code' => 'DIM_BURNOUT',
                    'is_reversed' => true,
                    'options' => [
                        ['id' => '1', 'label' => 'Nunca', 'numeric_value' => 1],
                        ['id' => '5', 'label' => 'Siempre', 'numeric_value' => 5],
                    ],
                ],
            ],
            'logic' => [],
        ],
    ]);

    app(InstrumentPublisherService::class)->publish($instrument);
    $instrument->refresh();

    return [$owner, $analyst, $instrument];
}

it('CP-10: exporta un ZIP dual con datos_codificados.csv, datos_etiquetados.csv y codebook.csv consistentes', function () {
    [, $analyst, $instrument] = setupSprint5Instrument();

    $session = $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
    ])->assertCreated()->json();

    $this->postJson(route('api.public.submissions.complete', $session['session_token']), [
        'answers_raw' => [
            'ITEM_01' => 5,
            'ITEM_02_INV' => 5, // invertido -> 1 ("Nunca")
        ],
    ])->assertOk();

    // Analyst tiene permiso de exportar datos
    $response = $this->actingAs($analyst)
        ->get(route('instruments.export', $instrument))
        ->assertOk();

    $zipPath = $response->baseResponse->getFile()->getPathname();
    $zip = new ZipArchive;
    expect($zip->open($zipPath))->toBeTrue();

    $codedCsv = $zip->getFromName('datos_codificados.csv');
    $labeledCsv = $zip->getFromName('datos_etiquetados.csv');
    $codebookCsv = $zip->getFromName('codebook.csv');
    $zip->close();

    expect($codedCsv)->toBeString()->toContain('ITEM_01,ITEM_02_INV,SCORE_DIM_BURNOUT')
        ->and($codedCsv)->toContain(',5,1,3')
        ->and($labeledCsv)->toBeString()->toContain(',Siempre,Nunca,3')
        ->and($codebookCsv)->toBeString()->toContain('ITEM_01')
        ->and($codebookCsv)->toContain('ITEM_02_INV');
});

it('CP-12: registra eventos view, start y block_dropoff en blk_03 y los muestra en analítica', function () {
    [$owner, , $instrument] = setupSprint5Instrument();

    $sessionToken = Str::random(32);

    $this->postJson(route('api.public.instruments.events.store', $instrument->slug), [
        'session_token' => $sessionToken,
        'event_type' => 'view',
    ])->assertCreated();

    $this->postJson(route('api.public.instruments.events.store', $instrument->slug), [
        'session_token' => $sessionToken,
        'event_type' => 'start',
    ])->assertCreated();

    $this->postJson(route('api.public.instruments.events.store', $instrument->slug), [
        'session_token' => $sessionToken,
        'event_type' => 'block_dropoff',
        'block_id' => 'blk_03',
    ])->assertCreated();

    expect(InstrumentEvent::where('instrument_id', $instrument->id)->count())->toBe(3)
        ->and(
            InstrumentEvent::where('instrument_id', $instrument->id)
                ->where('event_type', 'block_dropoff')
                ->where('block_id', 'blk_03')
                ->exists()
        )->toBeTrue();

    $this->actingAs($owner)
        ->get(route('instruments.analytics', $instrument))
        ->assertOk();
});

it('CP-13: despacha webhook firmado con X-Webhook-Signature HMAC-SHA256 válida y registra 200 en webhook_deliveries', function () {
    Http::fake([
        'https://hooks.example.test/*' => Http::response(['ok' => true], 200),
    ]);

    [, , $instrument] = setupSprint5Instrument();

    $secret = 'super-secret-key-for-hmac-test-123456';
    $endpoint = WebhookEndpoint::create([
        'instrument_id' => $instrument->id,
        'url' => 'https://hooks.example.test/encuestas',
        'secret_key' => $secret,
        'events' => ['submission.completed'],
        'is_active' => true,
        'created_at' => now(),
    ]);

    $session = $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
    ])->assertCreated()->json();

    $this->postJson(route('api.public.submissions.complete', $session['session_token']), [
        'answers_raw' => [
            'ITEM_01' => 5,
            'ITEM_02_INV' => 5,
        ],
    ])->assertOk();

    Http::assertSent(function (ClientRequest $request) use ($secret): bool {
        $expectedSignature = 'sha256='.hash_hmac('sha256', $request->body(), $secret);
        $data = $request->data();

        return $request->url() === 'https://hooks.example.test/encuestas'
            && $request->header('X-Webhook-Signature')[0] === $expectedSignature
            && ($data['event'] ?? null) === 'submission.completed'
            && ($data['answers_coded']['ITEM_02_INV'] ?? null) === 1
            && ($data['computed_scores']['DIM_BURNOUT'] ?? null) == 3;
    });

    $delivery = WebhookDelivery::where('webhook_endpoint_id', $endpoint->id)->first();
    expect($delivery)->not->toBeNull()
        ->and($delivery->response_status)->toBe(200)
        ->and($delivery->attempts)->toBe(1)
        ->and($delivery->delivered_at)->not->toBeNull();
});
