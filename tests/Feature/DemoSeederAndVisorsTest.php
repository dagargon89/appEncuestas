<?php

use App\Models\Instrument;
use App\Models\Submission;
use App\Models\User;
use Database\Seeders\BurnoutDemoSeeder;

it('ejecuta BurnoutDemoSeeder de forma idempotente creando 4 roles, instrumento publicado, envíos y embudo', function () {
    $this->seed(BurnoutDemoSeeder::class);
    $this->seed(BurnoutDemoSeeder::class); // idempotente

    $instrument = Instrument::where('slug', 'escala-burnout-demo')->firstOrFail();

    expect($instrument->versions()->count())->toBe(1)
        ->and($instrument->submissions()->count())->toBe(5)
        ->and($instrument->respondentTokens()->count())->toBe(5)
        ->and($instrument->events()->count())->toBeGreaterThanOrEqual(21);

    $owner = User::where('email', 'owner@appencuestas.test')->firstOrFail();
    $analyst = User::where('email', 'analyst@appencuestas.test')->firstOrFail();

    // Visor de respuestas y detalle accesibles por analyst
    $this->actingAs($analyst)
        ->get(route('instruments.submissions.index', $instrument))
        ->assertOk();

    /** @var Submission $submission */
    $submission = $instrument->submissions()->firstOrFail();
    $this->actingAs($analyst)
        ->get(route('instruments.submissions.show', [$instrument, $submission]))
        ->assertOk();

    // Visor de Codebook por versión
    $this->actingAs($analyst)
        ->get(route('instruments.codebook', ['instrument' => $instrument->id, 'version' => 1]))
        ->assertOk();

    // RF-14: Owner guarda theme_config personalizado y aparece en endpoint público
    $this->actingAs($owner)
        ->patchJson(route('instruments.draft.save', $instrument), [
            'theme_config' => [
                'accent_color' => '#7c3aed',
                'background_color' => '#f5f3ff',
                'surface_color' => '#ffffff',
                'border_radius' => '1.25rem',
                'font_family' => 'serif',
            ],
        ])
        ->assertOk();

    $this->getJson(route('api.public.instruments.show', $instrument->slug))
        ->assertOk()
        ->assertJsonPath('theme_config.accent_color', '#7c3aed')
        ->assertJsonPath('theme_config.font_family', 'serif');
});
