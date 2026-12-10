<?php

use App\Enums\WorkspaceRole;
use App\Models\Instrument;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Str;

function setupBuilderContext(WorkspaceRole $role = WorkspaceRole::Editor): array
{
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create();
    $workspace->users()->attach($user->id, ['role' => $role->value]);
    $instrument = Instrument::factory()->for($workspace)->create();

    return [$user, $workspace, $instrument];
}

it('CP-02: normaliza bloques insertados en Tiptap con Markdown y garantiza UUID únicos en draft_schema', function () {
    [$user, , $instrument] = setupBuilderContext(WorkspaceRole::Editor);

    $duplicateUuid = Str::uuid()->toString();

    $editorDoc = [
        'type' => 'doc',
        'content' => [
            [
                'type' => 'heading',
                'attrs' => ['level' => 2],
                'content' => [['type' => 'text', 'text' => 'Sección 1: Datos Generales']],
            ],
            [
                'type' => 'paragraph',
                'content' => [
                    ['type' => 'text', 'text' => 'Responde con '],
                    ['type' => 'text', 'text' => 'honestidad', 'marks' => [['type' => 'bold']]],
                ],
            ],
            [
                'type' => 'questionShortText',
                'attrs' => [
                    'block_id' => $duplicateUuid,
                    'label' => '¿Cuál es tu área de trabajo?',
                    'variable_code' => 'DEM_AREA',
                    'required' => true,
                ],
            ],
            [
                'type' => 'questionLikert',
                'attrs' => [
                    // Intencionalmente duplicado (caso copiar/pegar) para probar deduplicación
                    'block_id' => $duplicateUuid,
                    'label' => 'Me siento motivado en mi trabajo',
                    'variable_code' => 'MOT_01',
                    'dimension_code' => 'DIM_MOT',
                    'is_reversed' => false,
                ],
            ],
            [
                'type' => 'pageBreak',
                'attrs' => ['label' => 'Página 2'],
            ],
        ],
    ];

    $response = $this->actingAs($user)
        ->patchJson(route('instruments.draft.save', $instrument), [
            'editor_doc' => $editorDoc,
            'dimensions' => [
                ['code' => 'DIM_MOT', 'name' => 'Motivación', 'aggregation' => 'mean'],
            ],
        ]);

    $response->assertOk();

    $schema = $instrument->fresh()->draft_schema;

    expect($schema['schema_version'])->toBe('1.0')
        ->and($schema['blocks'])->toHaveCount(5)
        ->and($schema['blocks'][0]['type'])->toBe('content_markdown')
        ->and($schema['blocks'][0]['content'])->toBe('## Sección 1: Datos Generales')
        ->and($schema['blocks'][1]['content'])->toBe('Responde con **honestidad**')
        ->and($schema['blocks'][2]['type'])->toBe('question_short_text')
        ->and($schema['blocks'][3]['type'])->toBe('question_likert')
        ->and($schema['blocks'][4]['type'])->toBe('page_break');

    // Todos los bloques tienen UUID válido y único
    $blockIds = array_column($schema['blocks'], 'block_id');
    expect($blockIds)->toHaveCount(5)
        ->and(array_unique($blockIds))->toHaveCount(5);

    foreach ($blockIds as $id) {
        expect(Str::isUuid($id))->toBeTrue();
    }

    expect($schema['variables'])->toHaveCount(2)
        ->and($schema['variables'][0]['variable_code'])->toBe('DEM_AREA')
        ->and($schema['variables'][1]['variable_code'])->toBe('MOT_01');
});

it('CP-03: conserva variable_code único por fila en question_matrix y estructura de group aleatorizable', function () {
    [$user, , $instrument] = setupBuilderContext(WorkspaceRole::Owner);

    $editorDoc = [
        'type' => 'doc',
        'content' => [
            [
                'type' => 'questionGroup',
                'attrs' => [
                    'title' => 'Bloque Burnout',
                    'randomize_children' => true,
                ],
                'content' => [
                    [
                        'type' => 'questionLikert',
                        'attrs' => ['label' => 'Ítem A', 'variable_code' => 'GRP_A'],
                    ],
                    [
                        'type' => 'questionLikert',
                        'attrs' => ['label' => 'Ítem B', 'variable_code' => 'GRP_B'],
                    ],
                ],
            ],
            [
                'type' => 'questionMatrix',
                'attrs' => [
                    'label' => 'Frecuencia de síntomas',
                    'columns' => [
                        ['label' => 'Nunca', 'numeric_value' => 1],
                        ['label' => 'A veces', 'numeric_value' => 2],
                        ['label' => 'Siempre', 'numeric_value' => 3],
                    ],
                    'rows' => [
                        ['label' => 'Me siento agotado', 'variable_code' => 'BURN_01', 'dimension_code' => 'DIM_BURNOUT', 'is_reversed' => false],
                        ['label' => 'Me siento con energía', 'variable_code' => 'BURN_02_INV', 'dimension_code' => 'DIM_BURNOUT', 'is_reversed' => true],
                        ['label' => 'Me cuesta concentrarme', 'variable_code' => 'BURN_03', 'dimension_code' => 'DIM_BURNOUT', 'is_reversed' => false],
                    ],
                ],
            ],
        ],
    ];

    $this->actingAs($user)
        ->patchJson(route('instruments.draft.save', $instrument), [
            'editor_doc' => $editorDoc,
            'dimensions' => [
                ['code' => 'DIM_BURNOUT', 'name' => 'Burnout', 'aggregation' => 'mean'],
            ],
        ])
        ->assertOk();

    $schema = $instrument->fresh()->draft_schema;
    $group = $schema['blocks'][0];
    $matrix = $schema['blocks'][1];

    expect($group['type'])->toBe('group')
        ->and($group['randomize_children'])->toBeTrue()
        ->and($group['children'])->toHaveCount(2);

    expect($matrix['type'])->toBe('question_matrix')
        ->and($matrix['rows'])->toHaveCount(3)
        ->and(array_column($matrix['rows'], 'variable_code'))->toBe(['BURN_01', 'BURN_02_INV', 'BURN_03'])
        ->and($matrix['rows'][1]['is_reversed'])->toBeTrue();

    // 2 variables del grupo + 3 variables de la matriz
    $varCodes = array_column($schema['variables'], 'variable_code');
    expect($varCodes)->toBe(['GRP_A', 'GRP_B', 'BURN_01', 'BURN_02_INV', 'BURN_03']);
});

it('impide a un analyst acceder al constructor o guardar borradores', function () {
    [$analyst, , $instrument] = setupBuilderContext(WorkspaceRole::Analyst);

    $this->actingAs($analyst)
        ->get(route('instruments.builder', $instrument))
        ->assertForbidden();

    $this->actingAs($analyst)
        ->patchJson(route('instruments.draft.save', $instrument), ['title' => 'Intento'])
        ->assertForbidden();
});
