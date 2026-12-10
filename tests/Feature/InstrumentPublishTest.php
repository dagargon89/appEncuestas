<?php

use App\Enums\InstrumentStatus;
use App\Enums\WorkspaceRole;
use App\Models\Instrument;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Str;

function setupPublishInstrument(array $draftSchema, WorkspaceRole $role = WorkspaceRole::Editor): array
{
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create();
    $workspace->users()->attach($user->id, ['role' => $role->value]);

    $instrument = Instrument::factory()->for($workspace)->create([
        'draft_schema' => $draftSchema,
    ]);

    return [$user, $instrument];
}

it('CP-06: bloquea publicación con 422 si hay variable_code duplicado y publica v1 con codebook_snapshot si es válido', function () {
    $duplicateSchema = [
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
                'label' => 'Ítem 1',
                'variable_code' => 'DUP_VAR',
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
                'label' => 'Ítem 2',
                'variable_code' => 'DUP_VAR',
                'dimension_code' => 'DIM_BURNOUT',
                'is_reversed' => true,
                'options' => [
                    ['id' => '1', 'label' => 'Nunca', 'numeric_value' => 1],
                    ['id' => '5', 'label' => 'Siempre', 'numeric_value' => 5],
                ],
            ],
        ],
        'logic' => [],
    ];

    [$user, $instrument] = setupPublishInstrument($duplicateSchema);

    // 1) Con variable_code duplicado -> 422 y sin versiones creadas
    $this->actingAs($user)
        ->postJson(route('instruments.publish', $instrument))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['variables']);

    expect($instrument->versions()->count())->toBe(0)
        ->and($instrument->fresh()->status)->toBe(InstrumentStatus::Draft);

    // 2) Corregimos el duplicado y publicamos -> 201 + v1 + codebook_snapshot
    $validSchema = $duplicateSchema;
    $validSchema['blocks'][1]['variable_code'] = 'ITEM_02_INV';
    $instrument->update(['draft_schema' => $validSchema]);

    $response = $this->actingAs($user)
        ->postJson(route('instruments.publish', $instrument))
        ->assertCreated();

    $instrument->refresh();

    expect($instrument->status)->toBe(InstrumentStatus::Published)
        ->and($instrument->active_version_id)->not->toBeNull()
        ->and($instrument->versions()->count())->toBe(1);

    $version = $instrument->activeVersion;
    expect($version->version_number)->toBe(1)
        ->and($version->codebook_snapshot['variables'])->toHaveCount(2)
        ->and($version->codebook_snapshot['variables'][1]['variable_code'])->toBe('ITEM_02_INV')
        ->and($version->codebook_snapshot['variables'][1]['is_reversed'])->toBeTrue()
        ->and($version->codebook_snapshot['variables'][1]['min'])->toBe(1)
        ->and($version->codebook_snapshot['variables'][1]['max'])->toBe(5)
        ->and($version->codebook_snapshot['variables'][1]['value_labels'])->toBe(['1' => 'Nunca', '5' => 'Siempre']);

    $response->assertJsonPath('version.version_number', 1);

    // 3) El endpoint público devuelve el schema_snapshot activo
    $this->getJson(route('api.public.instruments.show', $instrument->slug))
        ->assertOk()
        ->assertJsonPath('version_number', 1)
        ->assertJsonPath('slug', $instrument->slug);
});

it('bloquea con 403 cuando un analyst intenta publicar un instrumento', function () {
    [$analyst, $instrument] = setupPublishInstrument([
        'schema_version' => '1.0',
        'blocks' => [
            ['block_id' => Str::uuid()->toString(), 'type' => 'question_short_text', 'label' => 'Nombre', 'variable_code' => 'NOMBRE'],
        ],
    ], WorkspaceRole::Analyst);

    $this->actingAs($analyst)
        ->postJson(route('instruments.publish', $instrument))
        ->assertForbidden();
});
