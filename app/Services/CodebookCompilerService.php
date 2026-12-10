<?php

namespace App\Services;

class CodebookCompilerService
{
    /**
     * @param  array<string, mixed>  $schema
     * @return array<string, mixed>
     */
    public function compile(array $schema): array
    {
        $entries = [];
        $blocks = is_array($schema['blocks'] ?? null) ? $schema['blocks'] : [];
        $this->collectEntries($blocks, $entries);

        return [
            'schema_version' => $schema['schema_version'] ?? '1.0',
            'compiled_at' => now()->toISOString(),
            'dimensions' => is_array($schema['dimensions'] ?? null) ? $schema['dimensions'] : [],
            'variables' => $entries,
        ];
    }

    /**
     * @param  array<int, mixed>  $blocks
     * @param  list<array<string, mixed>>  $entries
     */
    private function collectEntries(array $blocks, array &$entries): void
    {
        foreach ($blocks as $block) {
            if (! is_array($block) || ! is_string($block['type'] ?? null)) {
                continue;
            }

            $type = $block['type'];
            if ($type === 'group') {
                $children = is_array($block['children'] ?? null) ? $block['children'] : [];
                $this->collectEntries($children, $entries);

                continue;
            }

            if (in_array($type, ['content_markdown', 'content_callout', 'page_break'], true)) {
                continue;
            }

            if ($type === 'question_matrix') {
                $columns = is_array($block['columns'] ?? null) ? $block['columns'] : [];
                [$valueLabels, $min, $max] = $this->extractScaleMeta($columns);
                $rows = is_array($block['rows'] ?? null) ? $block['rows'] : [];

                foreach ($rows as $row) {
                    if (! is_array($row)) {
                        continue;
                    }
                    $entries[] = [
                        'variable_code' => (string) ($row['variable_code'] ?? ''),
                        'block_id' => (string) ($block['block_id'] ?? ''),
                        'row_id' => is_string($row['id'] ?? null) ? $row['id'] : null,
                        'label' => (string) ($row['label'] ?? ''),
                        'type' => 'question_matrix_row',
                        'dimension_code' => is_string($row['dimension_code'] ?? null) && $row['dimension_code'] !== ''
                            ? $row['dimension_code']
                            : null,
                        'is_reversed' => (bool) ($row['is_reversed'] ?? false),
                        'weight' => is_numeric($row['weight'] ?? null) ? (float) $row['weight'] : 1.0,
                        'value_labels' => $valueLabels,
                        'min' => $min,
                        'max' => $max,
                        'missing_code' => -99,
                    ];
                }

                continue;
            }

            $options = is_array($block['options'] ?? null) ? $block['options'] : [];
            if (count($options) > 0) {
                [$valueLabels, $min, $max] = $this->extractScaleMeta($options);
            } elseif ($type === 'question_boolean') {
                $valueLabels = [
                    '0' => (string) ($block['no_label'] ?? 'No'),
                    '1' => (string) ($block['yes_label'] ?? 'Sí'),
                ];
                $min = 0.0;
                $max = 1.0;
            } elseif ($type === 'question_consent') {
                $valueLabels = [
                    '0' => 'No aceptado',
                    '1' => 'Aceptado',
                ];
                $min = 0.0;
                $max = 1.0;
            } else {
                $valueLabels = [];
                $min = is_numeric($block['min'] ?? null) ? (float) $block['min'] : null;
                $max = is_numeric($block['max'] ?? null) ? (float) $block['max'] : null;
            }

            $entries[] = [
                'variable_code' => (string) ($block['variable_code'] ?? ''),
                'block_id' => (string) ($block['block_id'] ?? ''),
                'row_id' => null,
                'label' => (string) ($block['label'] ?? ''),
                'type' => $type,
                'dimension_code' => is_string($block['dimension_code'] ?? null) && $block['dimension_code'] !== ''
                    ? $block['dimension_code']
                    : null,
                'is_reversed' => (bool) ($block['is_reversed'] ?? false),
                'weight' => is_numeric($block['weight'] ?? null) ? (float) $block['weight'] : 1.0,
                'value_labels' => $valueLabels,
                'min' => $min,
                'max' => $max,
                'missing_code' => -99,
            ];
        }
    }

    /**
     * @param  array<int, mixed>  $options
     * @return array{0: array<string, string>, 1: float|null, 2: float|null}
     */
    private function extractScaleMeta(array $options): array
    {
        $labels = [];
        $nums = [];

        foreach ($options as $opt) {
            if (! is_array($opt) || ! is_numeric($opt['numeric_value'] ?? null)) {
                continue;
            }
            $num = (float) $opt['numeric_value'];
            $key = floor($num) === $num ? (string) (int) $num : (string) $num;
            $labels[$key] = (string) ($opt['label'] ?? $key);
            $nums[] = $num;
        }

        if (count($nums) === 0) {
            return [$labels, null, null];
        }

        return [$labels, min($nums), max($nums)];
    }
}
