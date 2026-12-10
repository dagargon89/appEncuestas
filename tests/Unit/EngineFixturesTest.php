<?php

use App\Services\LogicEvaluator;
use App\Services\ScoringEngineService;

it('EngineFixtures: motor PHP coincide 100% con todos los fixtures dorados (CP-04, CP-05 y matriz)', function (string $fixturePath) {
    /** @var array<string, mixed> $fixture */
    $fixture = json_decode((string) file_get_contents($fixturePath), true, 512, JSON_THROW_ON_ERROR);

    $engine = new ScoringEngineService(new LogicEvaluator);
    $result = $engine->evaluate($fixture['schema'], $fixture['answers_raw']);

    $expected = $fixture['expected'];

    expect($result['visible_block_ids'])->toBe($expected['visible_block_ids'])
        ->and($result['effective_answers_raw'])->toEqual($expected['effective_answers_raw'])
        ->and($result['answers_coded'])->toEqual($expected['answers_coded'])
        ->and($result['computed_scores'])->toEqual($expected['computed_scores']);
})->with(function (): array {
    $files = glob(__DIR__.'/../fixtures/engine/*.json') ?: [];
    $cases = [];
    foreach ($files as $file) {
        $cases[basename($file)] = [$file];
    }

    return $cases;
});
