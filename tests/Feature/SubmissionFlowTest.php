<?php

use App\Enums\WorkspaceRole;
use App\Models\Instrument;
use App\Models\Submission;
use App\Models\SubmissionAnswer;
use App\Models\SubmissionFile;
use App\Models\User;
use App\Models\Workspace;
use App\Services\InstrumentPublisherService;
use App\Services\RespondentTokenService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

function createPublishedMatrixAndFileInstrument(bool $requireToken = false): array
{
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create();
    $workspace->users()->attach($user->id, ['role' => WorkspaceRole::Owner->value]);

    $matrixBlockId = Str::uuid()->toString();
    $fileBlockId = Str::uuid()->toString();

    $instrument = Instrument::factory()->for($workspace)->create([
        'settings' => [
            'allow_partial_save' => true,
            'clear_value_on_hide' => true,
            'require_token' => $requireToken,
        ],
        'draft_schema' => [
            'schema_version' => '1.0',
            'meta' => [],
            'dimensions' => [
                ['code' => 'DIM_BURNOUT', 'name' => 'Burnout', 'description' => '', 'aggregation' => 'mean'],
            ],
            'variables' => [],
            'blocks' => [
                [
                    'block_id' => $matrixBlockId,
                    'type' => 'question_matrix',
                    'label' => 'Síntomas',
                    'columns' => [
                        ['id' => 'c1', 'label' => 'Nunca', 'numeric_value' => 1],
                        ['id' => 'c2', 'label' => 'A veces', 'numeric_value' => 2],
                        ['id' => 'c3', 'label' => 'Siempre', 'numeric_value' => 3],
                    ],
                    'rows' => [
                        ['id' => 'r1', 'label' => 'Agotado', 'variable_code' => 'BURN_01', 'dimension_code' => 'DIM_BURNOUT', 'is_reversed' => false, 'weight' => 1],
                        ['id' => 'r2', 'label' => 'Con energía', 'variable_code' => 'BURN_02_INV', 'dimension_code' => 'DIM_BURNOUT', 'is_reversed' => true, 'weight' => 1],
                        ['id' => 'r3', 'label' => 'Cansado', 'variable_code' => 'BURN_03', 'dimension_code' => 'DIM_BURNOUT', 'is_reversed' => false, 'weight' => 1],
                    ],
                ],
                [
                    'block_id' => $fileBlockId,
                    'type' => 'question_file',
                    'label' => 'Adjunto',
                    'variable_code' => 'DOC_ADJ',
                    'allowed_mimes' => ['application/pdf', 'image/png'],
                    'max_size_kb' => 2048,
                ],
            ],
            'logic' => [],
        ],
    ]);

    app(InstrumentPublisherService::class)->publish($instrument);
    $instrument->refresh();

    return [$user, $instrument, $matrixBlockId, $fileBlockId];
}

it('CP-07: guarda parcialmente respuestas y acumula latencias en telemetry al restaurar con session_token', function () {
    [, $instrument, $matrixBlockId] = createPublishedMatrixAndFileInstrument();

    $session = $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
    ])->assertCreated()->json();

    $token = $session['session_token'];

    $this->patchJson(route('api.public.submissions.update', $token), [
        'answers_raw' => ['BURN_01' => 3],
        'telemetry' => ['block_latencies_ms' => [$matrixBlockId => 1200]],
    ])->assertOk();

    $this->patchJson(route('api.public.submissions.update', $token), [
        'answers_raw' => ['BURN_01' => 3, 'BURN_02_INV' => 1],
        'telemetry' => ['block_latencies_ms' => [$matrixBlockId => 850]],
    ])->assertOk();

    // Al reabrir pestaña con el mismo session_token restaura respuestas y latencias acumuladas
    $restored = $this->getJson(route('api.public.submissions.show', $token))
        ->assertOk()
        ->json();

    expect($restored['answers_raw'])->toBe(['BURN_01' => 3, 'BURN_02_INV' => 1])
        ->and($restored['telemetry']['block_latencies_ms'][$matrixBlockId])->toBe(2050)
        ->and($restored['telemetry']['total_duration_ms'])->toBe(2050);
});

it('CP-08: valida require_token permitiendo max_uses=1 y rechazando el segundo uso', function () {
    [, $instrument] = createPublishedMatrixAndFileInstrument(requireToken: true);

    $tokens = app(RespondentTokenService::class)->generateBatch(
        instrument: $instrument,
        count: 1,
        wave: 'baseline',
        maxUses: 1,
        externalSubjects: ['participante-001@estudio.org'],
    );

    $tokenRecord = $tokens->firstOrFail();
    expect($tokenRecord->subject_hash)->toHaveLength(64)
        ->and($tokenRecord->wave)->toBe('baseline');

    // Sin token -> 403
    $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
    ])->assertForbidden();

    // Primer uso -> 201
    $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
        'token' => $tokenRecord->token_code,
    ])->assertCreated();

    expect($tokenRecord->fresh()->uses_count)->toBe(1);

    // Segundo uso -> 410 Gone
    $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
        'token' => $tokenRecord->token_code,
    ])->assertStatus(410);
});

it('CP-09: al completar envío con matriz de 3 filas, ProcessSubmissionJob aplana 3 filas en submission_answers', function () {
    [, $instrument, $matrixBlockId] = createPublishedMatrixAndFileInstrument();

    $session = $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
    ])->assertCreated()->json();

    $completeResp = $this->postJson(route('api.public.submissions.complete', $session['session_token']), [
        'answers_raw' => [
            'BURN_01' => 3,
            'BURN_02_INV' => 3, // invertido en 1-3 => (3+1)-3 = 1
            'BURN_03' => 2,
        ],
        'telemetry' => ['block_latencies_ms' => [$matrixBlockId => 4500]],
    ])->assertOk()->json();

    expect($completeResp['answers_coded'])->toBe([
        'BURN_01' => 3,
        'BURN_02_INV' => 1,
        'BURN_03' => 2,
    ])->and($completeResp['computed_scores']['DIM_BURNOUT'])->toEqual(2);

    $answers = SubmissionAnswer::where('submission_id', $session['submission_id'])
        ->orderBy('variable_code')
        ->get();

    expect($answers)->toHaveCount(3)
        ->and($answers->pluck('variable_code')->all())->toBe(['BURN_01', 'BURN_02_INV', 'BURN_03'])
        ->and($answers->pluck('numeric_value')->all())->toEqual([3.0, 1.0, 2.0])
        ->and($answers->pluck('dimension_code')->unique()->all())->toBe(['DIM_BURNOUT']);
});

it('CP-11: rechaza .exe con 422, guarda .pdf válido en disco privado y genera URL firmada temporal', function () {
    Storage::fake('local');
    [$user, $instrument, , $fileBlockId] = createPublishedMatrixAndFileInstrument();

    $session = $this->postJson(route('api.public.submissions.store'), [
        'slug' => $instrument->slug,
    ])->assertCreated()->json();

    // 1) Archivo ejecutable .exe (magic bytes MZ) -> 422
    $exeFile = UploadedFile::fake()->createWithContent('malware.exe', "MZ\x90\x00\x03\x00\x00\x00");
    $this->postJson(route('api.public.submissions.files.store', $session['session_token']), [
        'block_id' => $fileBlockId,
        'file' => $exeFile,
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['file']);

    // 2) Archivo PDF válido (magic bytes %PDF-1.4) -> 201 en disco privado
    $pdfFile = UploadedFile::fake()->createWithContent('consentimiento.pdf', "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");
    $upload = $this->postJson(route('api.public.submissions.files.store', $session['session_token']), [
        'block_id' => $fileBlockId,
        'file' => $pdfFile,
    ])->assertCreated()->json();

    $fileRecord = SubmissionFile::findOrFail($upload['file_id']);
    Storage::disk('local')->assertExists($fileRecord->path);

    // 3) Sin firma -> 403
    $this->get(route('files.signed.download', ['submissionFile' => $fileRecord->id]))
        ->assertForbidden();

    // 4) Backoffice autorizado obtiene URL firmada y descarga con 200
    $submission = Submission::findOrFail($session['submission_id']);
    $urlResponse = $this->actingAs($user)
        ->getJson(route('submissions.files.url', [$submission, $fileRecord]))
        ->assertOk()
        ->json();

    expect($urlResponse['url'])->toContain('signature=');

    $this->get($urlResponse['url'])->assertOk();
});
