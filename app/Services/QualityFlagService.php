<?php

namespace App\Services;

class QualityFlagService
{
    /**
     * @param  array<string, mixed>  $schema
     * @param  array<string, mixed>  $answersCoded
     * @param  array<string, mixed>  $telemetry
     * @return list<string>
     */
    public function evaluate(array $schema, array $answersCoded, array $telemetry): array
    {
        $flags = [];

        $answeredCount = count($answersCoded);
        $totalDurationMs = is_numeric($telemetry['total_duration_ms'] ?? null)
            ? (int) $telemetry['total_duration_ms']
            : 0;

        if ($answeredCount >= 3 && $totalDurationMs > 0 && ($totalDurationMs / $answeredCount) < 1000) {
            $flags[] = 'speeder';
        }

        $blocks = is_array($schema['blocks'] ?? null) ? $schema['blocks'] : [];
        if ($this->hasStraightlining($blocks, $answersCoded)) {
            $flags[] = 'straightlining';
        }

        return $flags;
    }

    /**
     * @param  array<int, mixed>  $blocks
     * @param  array<string, mixed>  $answersCoded
     */
    private function hasStraightlining(array $blocks, array $answersCoded): bool
    {
        foreach ($blocks as $block) {
            if (! is_array($block) || ! is_string($block['type'] ?? null)) {
                continue;
            }

            if ($block['type'] === 'group') {
                $children = is_array($block['children'] ?? null) ? $block['children'] : [];
                if ($this->hasStraightlining($children, $answersCoded)) {
                    return true;
                }

                continue;
            }

            if ($block['type'] !== 'question_matrix') {
                continue;
            }

            $rows = is_array($block['rows'] ?? null) ? $block['rows'] : [];
            $values = [];
            foreach ($rows as $row) {
                if (! is_array($row) || ! is_string($row['variable_code'] ?? null)) {
                    continue;
                }
                $code = $row['variable_code'];
                if (array_key_exists($code, $answersCoded) && is_numeric($answersCoded[$code])) {
                    $values[] = (float) $answersCoded[$code];
                }
            }

            if (count($values) >= 4 && count(array_unique($values)) === 1) {
                return true;
            }
        }

        return false;
    }
}
