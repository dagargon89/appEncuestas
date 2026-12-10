<?php

namespace Database\Seeders;

use App\Enums\AccountStatus;
use App\Enums\InstrumentEventType;
use App\Enums\SubmissionStatus;
use App\Enums\SystemRole;
use App\Enums\WorkspaceRole;
use App\Jobs\ProcessSubmissionJob;
use App\Models\Instrument;
use App\Models\InstrumentEvent;
use App\Models\Submission;
use App\Models\User;
use App\Models\Workspace;
use App\Services\InstrumentPublisherService;
use App\Services\QualityFlagService;
use App\Services\RespondentTokenService;
use App\Services\ScoringEngineService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class BurnoutDemoSeeder extends Seeder
{
    public function run(): void
    {
        $owner = User::firstOrCreate(
            ['email' => 'owner@appencuestas.test'],
            [
                'name' => 'David Owner',
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
                'system_role' => SystemRole::Admin,
                'account_status' => AccountStatus::Approved,
                'can_create_workspaces' => true,
                'approved_at' => now(),
            ],
        );
        $editor = User::firstOrCreate(
            ['email' => 'editor@appencuestas.test'],
            [
                'name' => 'Elena Editor',
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
                'system_role' => SystemRole::User,
                'account_status' => AccountStatus::Approved,
                'can_create_workspaces' => true,
                'approved_at' => now(),
            ],
        );
        $analyst = User::firstOrCreate(
            ['email' => 'analyst@appencuestas.test'],
            [
                'name' => 'Andrés Analista',
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
                'system_role' => SystemRole::User,
                'account_status' => AccountStatus::Approved,
                'can_create_workspaces' => false,
                'approved_at' => now(),
            ],
        );
        $auditor = User::firstOrCreate(
            ['email' => 'auditor@appencuestas.test'],
            [
                'name' => 'Aura Auditora',
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
                'system_role' => SystemRole::User,
                'account_status' => AccountStatus::Approved,
                'can_create_workspaces' => false,
                'approved_at' => now(),
            ],
        );

        $workspace = Workspace::firstOrCreate(
            ['slug' => 'laboratorio-psicometria'],
            [
                'name' => 'Laboratorio de Psicometría',
                'default_theme' => [
                    'accent_color' => '#0f766e',
                    'background_color' => '#f8fafc',
                    'surface_color' => '#ffffff',
                    'border_radius' => '0.75rem',
                    'font_family' => 'sans',
                ],
                'settings' => ['retention_days' => 365],
            ],
        );

        $workspace->users()->syncWithoutDetaching([
            $owner->id => ['role' => WorkspaceRole::Owner->value],
            $editor->id => ['role' => WorkspaceRole::Editor->value],
            $analyst->id => ['role' => WorkspaceRole::Analyst->value],
            $auditor->id => ['role' => WorkspaceRole::Auditor->value],
        ]);

        $existingInstrument = Instrument::where('slug', 'escala-burnout-demo')->first();
        if ($existingInstrument !== null) {
            return;
        }

        $bNombre = '10000000-0000-4000-8000-000000000001';
        $bP1 = '10000000-0000-4000-8000-000000000002';
        $bP2 = '10000000-0000-4000-8000-000000000003';
        $bGroup = '10000000-0000-4000-8000-000000000004';
        $bLikert1 = '10000000-0000-4000-8000-000000000005';
        $bLikert2 = '10000000-0000-4000-8000-000000000006';
        $bMatrix = '10000000-0000-4000-8000-000000000007';
        $bFile = '10000000-0000-4000-8000-000000000008';

        $likertOpts = [
            ['id' => 'lk1', 'label' => 'Totalmente en desacuerdo', 'numeric_value' => 1],
            ['id' => 'lk2', 'label' => 'En desacuerdo', 'numeric_value' => 2],
            ['id' => 'lk3', 'label' => 'Neutral', 'numeric_value' => 3],
            ['id' => 'lk4', 'label' => 'De acuerdo', 'numeric_value' => 4],
            ['id' => 'lk5', 'label' => 'Totalmente de acuerdo', 'numeric_value' => 5],
        ];

        $instrument = Instrument::create([
            'workspace_id' => $workspace->id,
            'title' => 'Escala de Burnout Laboral (Demo)',
            'slug' => 'escala-burnout-demo',
            'description' => 'Instrumento de demostración con dimensiones psicométricas, ítems invertidos, lógica condicional, piping y matriz.',
            'theme_config' => $workspace->default_theme,
            'settings' => [
                'allow_partial_save' => true,
                'clear_value_on_hide' => true,
                'require_token' => false,
            ],
            'draft_schema' => [
                'schema_version' => '1.0',
                'meta' => ['author' => 'Laboratorio de Psicometría'],
                'dimensions' => [
                    ['code' => 'DIM_AGOTAMIENTO', 'name' => 'Agotamiento Emocional', 'description' => 'Nivel de desgaste percibido', 'aggregation' => 'mean'],
                    ['code' => 'DIM_SINTOMAS', 'name' => 'Síntomas Físicos', 'description' => 'Frecuencia semanal de síntomas', 'aggregation' => 'mean'],
                ],
                'variables' => [],
                'blocks' => [
                    [
                        'block_id' => '10000000-0000-4000-8000-000000000000',
                        'type' => 'content_markdown',
                        'content' => "## Bienvenido\nEste cuestionario toma menos de **3 minutos** y tus respuestas son completamente confidenciales.",
                    ],
                    [
                        'block_id' => $bNombre,
                        'type' => 'question_short_text',
                        'label' => '¿Cómo prefieres que te llamemos?',
                        'help_text' => 'Opcional, solo para personalizar las siguientes preguntas.',
                        'required' => false,
                        'variable_code' => 'NOMBRE',
                    ],
                    [
                        'block_id' => $bP1,
                        'type' => 'question_single_choice',
                        'label' => 'Hola {{NOMBRE | participante}}, ¿has experimentado fatiga laboral en las últimas 2 semanas?',
                        'required' => true,
                        'variable_code' => 'P1_FATIGA',
                        'options' => [
                            ['id' => 'no', 'label' => 'No', 'numeric_value' => 0],
                            ['id' => 'si', 'label' => 'Sí', 'numeric_value' => 1],
                        ],
                    ],
                    [
                        'block_id' => $bP2,
                        'type' => 'question_number',
                        'label' => '¿Qué intensidad de fatiga percibiste (1 a 10)?',
                        'required' => false,
                        'clear_value_on_hide' => true,
                        'variable_code' => 'P2_INTENSIDAD',
                        'min' => 1,
                        'max' => 10,
                        'step' => 1,
                    ],
                    [
                        'block_id' => '10000000-0000-4000-8000-000000000009',
                        'type' => 'page_break',
                        'label' => 'Escala Psicométrica',
                    ],
                    [
                        'block_id' => $bGroup,
                        'type' => 'group',
                        'title' => 'Percepción laboral (orden aleatorizado)',
                        'randomize_children' => true,
                        'children' => [
                            [
                                'block_id' => $bLikert1,
                                'type' => 'question_likert',
                                'label' => 'Al terminar mi jornada me siento emocionalmente agotado.',
                                'required' => true,
                                'variable_code' => 'BURN_01',
                                'dimension_code' => 'DIM_AGOTAMIENTO',
                                'is_reversed' => false,
                                'options' => $likertOpts,
                            ],
                            [
                                'block_id' => $bLikert2,
                                'type' => 'question_likert',
                                'label' => 'Me siento con mucha energía al iniciar el día laboral.',
                                'required' => true,
                                'variable_code' => 'BURN_02_INV',
                                'dimension_code' => 'DIM_AGOTAMIENTO',
                                'is_reversed' => true,
                                'options' => $likertOpts,
                            ],
                        ],
                    ],
                    [
                        'block_id' => $bMatrix,
                        'type' => 'question_matrix',
                        'label' => 'Indica la frecuencia con la que experimentas los siguientes síntomas:',
                        'required' => true,
                        'columns' => [
                            ['id' => 'c1', 'label' => 'Nunca', 'numeric_value' => 1],
                            ['id' => 'c2', 'label' => 'A veces', 'numeric_value' => 2],
                            ['id' => 'c3', 'label' => 'Frecuentemente', 'numeric_value' => 3],
                            ['id' => 'c4', 'label' => 'Siempre', 'numeric_value' => 4],
                        ],
                        'rows' => [
                            ['id' => 'r1', 'label' => 'Dificultad para conciliar el sueño', 'variable_code' => 'SINT_01', 'dimension_code' => 'DIM_SINTOMAS', 'is_reversed' => false, 'weight' => 1],
                            ['id' => 'r2', 'label' => 'Tensión muscular o cefaleas', 'variable_code' => 'SINT_02', 'dimension_code' => 'DIM_SINTOMAS', 'is_reversed' => false, 'weight' => 1],
                            ['id' => 'r3', 'label' => 'Dificultad para concentrarme', 'variable_code' => 'SINT_03', 'dimension_code' => 'DIM_SINTOMAS', 'is_reversed' => false, 'weight' => 1],
                            ['id' => 'r4', 'label' => 'Sensación de descanso al despertar', 'variable_code' => 'SINT_04_INV', 'dimension_code' => 'DIM_SINTOMAS', 'is_reversed' => true, 'weight' => 1],
                        ],
                    ],
                    [
                        'block_id' => $bFile,
                        'type' => 'question_file',
                        'label' => 'Consentimiento informado firmado (PDF opcional)',
                        'required' => false,
                        'variable_code' => 'DOC_CONSENT',
                        'allowed_mimes' => ['application/pdf', 'image/png', 'image/jpeg'],
                        'max_size_kb' => 5120,
                    ],
                ],
                'logic' => [
                    [
                        'id' => 'rule-fatiga',
                        'target_block_id' => $bP2,
                        'action' => 'show',
                        'match' => 'all',
                        'conditions' => [
                            ['variable_code' => 'P1_FATIGA', 'operator' => 'eq', 'value' => 1],
                        ],
                    ],
                ],
            ],
        ]);

        $version = app(InstrumentPublisherService::class)->publish($instrument);
        $instrument->refresh();

        app(RespondentTokenService::class)->generateBatch(
            instrument: $instrument,
            count: 5,
            wave: 'baseline',
            maxUses: 1,
            externalSubjects: ['sujeto-01', 'sujeto-02', 'sujeto-03', 'sujeto-04', 'sujeto-05'],
        );

        $scoring = app(ScoringEngineService::class);
        $quality = app(QualityFlagService::class);

        $samples = [
            ['raw' => ['NOMBRE' => 'Sofía', 'P1_FATIGA' => 1, 'P2_INTENSIDAD' => 7, 'BURN_01' => 4, 'BURN_02_INV' => 2, 'SINT_01' => 3, 'SINT_02' => 2, 'SINT_03' => 3, 'SINT_04_INV' => 2], 'dur' => 42000],
            ['raw' => ['NOMBRE' => 'Carlos', 'P1_FATIGA' => 0, 'BURN_01' => 2, 'BURN_02_INV' => 5, 'SINT_01' => 1, 'SINT_02' => 1, 'SINT_03' => 2, 'SINT_04_INV' => 4], 'dur' => 38000],
            ['raw' => ['NOMBRE' => 'Lucía', 'P1_FATIGA' => 1, 'P2_INTENSIDAD' => 9, 'BURN_01' => 5, 'BURN_02_INV' => 1, 'SINT_01' => 4, 'SINT_02' => 4, 'SINT_03' => 3, 'SINT_04_INV' => 1], 'dur' => 51000],
            // Speeder (duración < 1s/ítem)
            ['raw' => ['NOMBRE' => 'BotTest', 'P1_FATIGA' => 1, 'P2_INTENSIDAD' => 5, 'BURN_01' => 3, 'BURN_02_INV' => 3, 'SINT_01' => 2, 'SINT_02' => 3, 'SINT_03' => 2, 'SINT_04_INV' => 3], 'dur' => 2100],
            // Straightlining (4 filas de matriz con mismo valor codificado)
            ['raw' => ['NOMBRE' => 'Plano', 'P1_FATIGA' => 0, 'BURN_01' => 3, 'BURN_02_INV' => 3, 'SINT_01' => 2, 'SINT_02' => 2, 'SINT_03' => 2, 'SINT_04_INV' => 3], 'dur' => 25000],
        ];

        foreach ($samples as $idx => $sample) {
            $eval = $scoring->evaluate($version->schema_snapshot, $sample['raw'], true);
            $telemetry = [
                'total_duration_ms' => $sample['dur'],
                'block_latencies_ms' => [$bMatrix => (int) ($sample['dur'] * 0.6)],
                'quality_flags' => [],
            ];
            $telemetry['quality_flags'] = $quality->evaluate($version->schema_snapshot, $eval['answers_coded'], $telemetry);

            $sessionToken = 'demo-session-'.($idx + 1).'-'.Str::lower(Str::random(12));
            $submission = Submission::create([
                'instrument_id' => $instrument->id,
                'instrument_version_id' => $version->id,
                'session_token' => $sessionToken,
                'status' => SubmissionStatus::Completed,
                'answers_raw' => $eval['effective_answers_raw'],
                'answers_coded' => $eval['answers_coded'],
                'computed_scores' => $eval['computed_scores'],
                'telemetry' => $telemetry,
                'started_at' => now()->subMinutes(10 - $idx),
                'completed_at' => now()->subMinutes(9 - $idx),
            ]);

            ProcessSubmissionJob::dispatchSync($submission->id);

            foreach ([InstrumentEventType::View, InstrumentEventType::Start, InstrumentEventType::Complete] as $ev) {
                InstrumentEvent::create([
                    'instrument_id' => $instrument->id,
                    'instrument_version_id' => $version->id,
                    'session_token' => $sessionToken,
                    'event_type' => $ev,
                    'created_at' => now()->subMinutes(9 - $idx),
                ]);
            }
        }

        // 2 sesiones abandonadas en la matriz para demostrar el embudo
        for ($i = 1; $i <= 2; $i++) {
            $dropSession = 'demo-dropoff-'.$i.'-'.Str::lower(Str::random(10));
            InstrumentEvent::create([
                'instrument_id' => $instrument->id,
                'instrument_version_id' => $version->id,
                'session_token' => $dropSession,
                'event_type' => InstrumentEventType::View,
                'created_at' => now()->subMinutes(5),
            ]);
            InstrumentEvent::create([
                'instrument_id' => $instrument->id,
                'instrument_version_id' => $version->id,
                'session_token' => $dropSession,
                'event_type' => InstrumentEventType::Start,
                'created_at' => now()->subMinutes(4),
            ]);
            InstrumentEvent::create([
                'instrument_id' => $instrument->id,
                'instrument_version_id' => $version->id,
                'session_token' => $dropSession,
                'event_type' => InstrumentEventType::BlockDropoff,
                'block_id' => $bMatrix,
                'created_at' => now()->subMinutes(3),
            ]);
        }
    }
}
