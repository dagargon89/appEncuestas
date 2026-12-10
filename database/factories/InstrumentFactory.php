<?php

namespace Database\Factories;

use App\Enums\InstrumentStatus;
use App\Models\Instrument;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Instrument>
 */
class InstrumentFactory extends Factory
{
    protected $model = Instrument::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $title = fake()->sentence(4);

        return [
            'workspace_id' => Workspace::factory(),
            'title' => $title,
            'slug' => Str::slug($title).'-'.Str::lower(Str::random(6)),
            'description' => fake()->optional()->paragraph(),
            'status' => InstrumentStatus::Draft,
            'draft_schema' => [
                'schema_version' => '1.0',
                'meta' => [],
                'dimensions' => [],
                'variables' => [],
                'blocks' => [],
                'logic' => [],
            ],
            'theme_config' => [],
            'settings' => [
                'allow_partial_save' => true,
                'clear_value_on_hide' => true,
                'require_token' => false,
            ],
        ];
    }
}
