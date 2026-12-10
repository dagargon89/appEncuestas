<?php

namespace App\Services;

class ScoringEngineService
{
    public function __construct(
        private readonly LogicEvaluator $logicEvaluator,
    ) {}

    /**
     * @param  array<string, mixed>  $schema
     * @param  array<string, mixed>  $answersRaw
     * @return array{
     *   visible_block_ids: list<string>,
     *   effective_answers_raw: array<string, mixed>,
     *   answers_coded: array<string, mixed>,
     *   computed_scores: array<string, float>
     * }
     */
    public function evaluate(array $schema, array $answersRaw, bool $defaultClearOnHide = true): array
    {
        $logicResult = $this->logicEvaluator->evaluate($schema, $answersRaw, $defaultClearOnHide);
        $visibleSet = array_fill_keys($logicResult['visible_block_ids'], true);
        $effectiveRaw = $logicResult['effective_answers_raw'];

        $answersCoded = [];
        /** @var array<string, list<array{value: float, weight: float}>> $dimensionItems */
        $dimensionItems = [];

        $blocks = is_array($schema['blocks'] ?? null) ? $schema['blocks'] : [];
        $this->codeBlocks($blocks, $visibleSet, $effectiveRaw, $answersCoded, $dimensionItems);

        $computedScores = [];
        $dimensions = is_array($schema['dimensions'] ?? null) ? $schema['dimensions'] : [];

        foreach ($dimensions as $dim) {
            if (! is_array($dim) || ! is_string($dim['code'] ?? null)) {
                continue;
            }
            $code = $dim['code'];
            $items = $dimensionItems[$code] ?? [];
            if (count($items) === 0) {
                continue;
            }

            $weightedSum = 0.0;
            $totalWeight = 0.0;
            foreach ($items as $item) {
                $weightedSum += $item['value'] * $item['weight'];
                $totalWeight += $item['weight'];
            }

            $aggregation = ($dim['aggregation'] ?? 'mean') === 'sum' ? 'sum' : 'mean';
            $score = $aggregation === 'sum'
                ? $weightedSum
                : ($totalWeight > 0 ? $weightedSum / $totalWeight : 0.0);

            $computedScores[$code] = round($score, 4);
        }

        return [
            'visible_block_ids' => $logicResult['visible_block_ids'],
            'effective_answers_raw' => $effectiveRaw,
            'answers_coded' => $answersCoded,
            'computed_scores' => $computedScores,
        ];
    }

    /**
     * @param  array<int, mixed>  $blocks
     * @param  array<string, bool>  $visibleSet
     * @param  array<string, mixed>  $answersRaw
     * @param  array<string, mixed>  $answersCoded
     * @param  array<string, list<array{value: float, weight: float}>>  $dimensionItems
     */
    private function codeBlocks(
        array $blocks,
        array $visibleSet,
        array $answersRaw,
        array &$answersCoded,
        array &$dimensionItems,
    ): void {
        foreach ($blocks as $block) {
            if (! is_array($block) || ! is_string($block['block_id'] ?? null)) {
                continue;
            }
            if (! isset($visibleSet[$block['block_id']])) {
                continue;
            }

            $type = (string) ($block['type'] ?? '');
            if ($type === 'group') {
                $children = is_array($block['children'] ?? null) ? $block['children'] : [];
                $this->codeBlocks($children, $visibleSet, $answersRaw, $answersCoded, $dimensionItems);

                continue;
            }

            if (in_array($type, ['content_markdown', 'content_callout', 'page_break'], true)) {
                continue;
            }

            if ($type === 'question_matrix') {
                $columns = is_array($block['columns'] ?? null) ? $block['columns'] : [];
                $scaleValues = $this->extractScaleValues($columns);
                $rows = is_array($block['rows'] ?? null) ? $block['rows'] : [];

                foreach ($rows as $row) {
                    if (! is_array($row) || ! is_string($row['variable_code'] ?? null)) {
                        continue;
                    }
                    $varCode = $row['variable_code'];
                    if (! array_key_exists($varCode, $answersRaw)) {
                        continue;
                    }
                    $numeric = $this->resolveOptionNumericValue($answersRaw[$varCode], $columns);
                    if ($numeric === null) {
                        continue;
                    }
                    $coded = $this->applyReverse($numeric, $scaleValues, (bool) ($row['is_reversed'] ?? false));
                    $answersCoded[$varCode] = $this->normalizeNumber($coded);

                    $dimCode = is_string($row['dimension_code'] ?? null) && $row['dimension_code'] !== ''
                        ? $row['dimension_code']
                        : null;
                    if ($dimCode !== null) {
                        $weight = is_numeric($row['weight'] ?? null) ? (float) $row['weight'] : 1.0;
                        $dimensionItems[$dimCode][] = ['value' => $coded, 'weight' => $weight];
                    }
                }

                continue;
            }

            $varCode = is_string($block['variable_code'] ?? null) ? $block['variable_code'] : '';
            if ($varCode === '' || ! array_key_exists($varCode, $answersRaw)) {
                continue;
            }

            $raw = $answersRaw[$varCode];
            if ($raw === null || $raw === '') {
                continue;
            }

            if (in_array($type, ['question_likert', 'question_single_choice', 'question_dropdown'], true)) {
                $options = is_array($block['options'] ?? null) ? $block['options'] : [];
                $numeric = $this->resolveOptionNumericValue($raw, $options);
                if ($numeric === null) {
                    continue;
                }
                $coded = $this->applyReverse(
                    $numeric,
                    $this->extractScaleValues($options),
                    (bool) ($block['is_reversed'] ?? false),
                );
                $answersCoded[$varCode] = $this->normalizeNumber($coded);

                $dimCode = is_string($block['dimension_code'] ?? null) && $block['dimension_code'] !== ''
                    ? $block['dimension_code']
                    : null;
                if ($dimCode !== null) {
                    $weight = is_numeric($block['weight'] ?? null) ? (float) $block['weight'] : 1.0;
                    $dimensionItems[$dimCode][] = ['value' => $coded, 'weight' => $weight];
                }

                continue;
            }

            if (in_array($type, ['question_boolean', 'question_consent'], true)) {
                $boolVal = is_bool($raw)
                    ? $raw
                    : in_array(strtolower((string) $raw), ['1', 'true', 'yes', 'si', 'sí'], true);
                $numeric = $boolVal ? 1.0 : 0.0;
                $coded = $type === 'question_boolean'
                    ? $this->applyReverse($numeric, [0.0, 1.0], (bool) ($block['is_reversed'] ?? false))
                    : $numeric;
                $answersCoded[$varCode] = $this->normalizeNumber($coded);

                $dimCode = is_string($block['dimension_code'] ?? null) && $block['dimension_code'] !== ''
                    ? $block['dimension_code']
                    : null;
                if ($dimCode !== null) {
                    $weight = is_numeric($block['weight'] ?? null) ? (float) $block['weight'] : 1.0;
                    $dimensionItems[$dimCode][] = ['value' => $coded, 'weight' => $weight];
                }

                continue;
            }

            if (in_array($type, ['question_nps', 'question_rating', 'question_slider'], true)) {
                if (! is_numeric($raw)) {
                    continue;
                }
                $num = (float) $raw;
                $minVal = is_numeric($block['min'] ?? null)
                    ? (float) $block['min']
                    : ($type === 'question_rating' ? 1.0 : 0.0);
                $maxVal = is_numeric($block['max'] ?? null)
                    ? (float) $block['max']
                    : ($type === 'question_nps' ? 10.0 : ($type === 'question_rating' ? 5.0 : 100.0));
                $coded = $this->applyReverse($num, [$minVal, $maxVal], (bool) ($block['is_reversed'] ?? false));
                $answersCoded[$varCode] = $this->normalizeNumber($coded);

                $dimCode = is_string($block['dimension_code'] ?? null) && $block['dimension_code'] !== ''
                    ? $block['dimension_code']
                    : null;
                if ($dimCode !== null) {
                    $weight = is_numeric($block['weight'] ?? null) ? (float) $block['weight'] : 1.0;
                    $dimensionItems[$dimCode][] = ['value' => $coded, 'weight' => $weight];
                }

                continue;
            }

            if ($type === 'question_number') {
                if (! is_numeric($raw)) {
                    continue;
                }
                $num = (float) $raw;
                $answersCoded[$varCode] = $this->normalizeNumber($num);

                $dimCode = is_string($block['dimension_code'] ?? null) && $block['dimension_code'] !== ''
                    ? $block['dimension_code']
                    : null;
                if ($dimCode !== null) {
                    $weight = is_numeric($block['weight'] ?? null) ? (float) $block['weight'] : 1.0;
                    $dimensionItems[$dimCode][] = ['value' => $num, 'weight' => $weight];
                }

                continue;
            }

            $answersCoded[$varCode] = $raw;
        }
    }

    /**
     * @param  array<int, mixed>  $options
     * @return list<float>
     */
    private function extractScaleValues(array $options): array
    {
        $values = [];
        foreach ($options as $opt) {
            if (is_array($opt) && is_numeric($opt['numeric_value'] ?? null)) {
                $values[] = (float) $opt['numeric_value'];
            }
        }

        return $values;
    }

    /**
     * @param  array<int, mixed>  $options
     */
    private function resolveOptionNumericValue(mixed $raw, array $options): ?float
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        if (is_int($raw) || is_float($raw)) {
            return (float) $raw;
        }
        if (is_string($raw) && is_numeric(trim($raw))) {
            return (float) trim($raw);
        }
        foreach ($options as $opt) {
            if (! is_array($opt)) {
                continue;
            }
            if ((string) ($opt['id'] ?? '') === (string) $raw || (string) ($opt['label'] ?? '') === (string) $raw) {
                return is_numeric($opt['numeric_value'] ?? null) ? (float) $opt['numeric_value'] : null;
            }
        }

        return null;
    }

    /**
     * @param  list<float>  $scaleValues
     */
    private function applyReverse(float $val, array $scaleValues, bool $isReversed): float
    {
        if (! $isReversed || count($scaleValues) === 0) {
            return $val;
        }

        return (max($scaleValues) + min($scaleValues)) - $val;
    }

    private function normalizeNumber(float $val): int|float
    {
        return floor($val) === $val ? (int) $val : round($val, 4);
    }
}
