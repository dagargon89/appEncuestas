<?php

namespace App\Services;

class LogicEvaluator
{
    /**
     * @param  array<string, mixed>  $schema
     * @param  array<string, mixed>  $answersRaw
     * @return array{visible_block_ids: list<string>, effective_answers_raw: array<string, mixed>}
     */
    public function evaluate(array $schema, array $answersRaw, bool $defaultClearOnHide = true): array
    {
        /** @var array<string, list<array<string, mixed>>> $rulesByTarget */
        $rulesByTarget = [];
        $logic = is_array($schema['logic'] ?? null) ? $schema['logic'] : [];

        foreach ($logic as $rule) {
            if (! is_array($rule) || ! is_string($rule['target_block_id'] ?? null)) {
                continue;
            }
            $rulesByTarget[$rule['target_block_id']][] = $rule;
        }

        $currentAnswers = $answersRaw;
        $visible = [];
        $blocks = is_array($schema['blocks'] ?? null) ? $schema['blocks'] : [];

        for ($iter = 0; $iter < 10; $iter++) {
            $visible = [];
            $hiddenClearableVars = [];

            $this->collectBlocks(
                $blocks,
                $rulesByTarget,
                $currentAnswers,
                $visible,
                $hiddenClearableVars,
                true,
                $defaultClearOnHide,
            );

            $changed = false;
            foreach (array_keys($hiddenClearableVars) as $varCode) {
                if (array_key_exists($varCode, $currentAnswers)) {
                    unset($currentAnswers[$varCode]);
                    $changed = true;
                }
            }

            if (! $changed) {
                break;
            }
        }

        return [
            'visible_block_ids' => $visible,
            'effective_answers_raw' => $currentAnswers,
        ];
    }

    /**
     * @param  array<int, mixed>  $blocks
     * @param  array<string, list<array<string, mixed>>>  $rulesByTarget
     * @param  array<string, mixed>  $answers
     * @param  list<string>  $visible
     * @param  array<string, bool>  $hiddenClearableVars
     */
    private function collectBlocks(
        array $blocks,
        array $rulesByTarget,
        array $answers,
        array &$visible,
        array &$hiddenClearableVars,
        bool $parentVisible,
        bool $defaultClearOnHide,
    ): void {
        foreach ($blocks as $block) {
            if (! is_array($block) || ! is_string($block['block_id'] ?? null)) {
                continue;
            }

            $blockId = $block['block_id'];
            $isVisible = $parentVisible;

            if ($isVisible) {
                $rules = $rulesByTarget[$blockId] ?? [];
                $showRules = array_values(array_filter($rules, fn (array $r): bool => ($r['action'] ?? '') === 'show'));
                $hideRules = array_values(array_filter($rules, fn (array $r): bool => ($r['action'] ?? '') === 'hide'));

                if (count($showRules) > 0) {
                    $isVisible = false;
                    foreach ($showRules as $rule) {
                        if ($this->evaluateRule($rule, $answers)) {
                            $isVisible = true;
                            break;
                        }
                    }
                }

                if ($isVisible) {
                    foreach ($hideRules as $rule) {
                        if ($this->evaluateRule($rule, $answers)) {
                            $isVisible = false;
                            break;
                        }
                    }
                }
            }

            if ($isVisible) {
                $visible[] = $blockId;
            }

            $type = (string) ($block['type'] ?? '');
            if ($type === 'group') {
                $children = is_array($block['children'] ?? null) ? $block['children'] : [];
                $this->collectBlocks(
                    $children,
                    $rulesByTarget,
                    $answers,
                    $visible,
                    $hiddenClearableVars,
                    $isVisible,
                    $defaultClearOnHide,
                );

                continue;
            }

            if (! $isVisible && ! in_array($type, ['content_markdown', 'content_callout', 'page_break'], true)) {
                $shouldClear = array_key_exists('clear_value_on_hide', $block)
                    ? (bool) $block['clear_value_on_hide']
                    : $defaultClearOnHide;

                if ($shouldClear) {
                    if ($type === 'question_matrix') {
                        foreach (is_array($block['rows'] ?? null) ? $block['rows'] : [] as $row) {
                            if (is_array($row) && is_string($row['variable_code'] ?? null)) {
                                $hiddenClearableVars[$row['variable_code']] = true;
                            }
                        }
                    } elseif (is_string($block['variable_code'] ?? null)) {
                        $hiddenClearableVars[$block['variable_code']] = true;
                    }
                }
            }
        }
    }

    /**
     * @param  array<string, mixed>  $rule
     * @param  array<string, mixed>  $answers
     */
    private function evaluateRule(array $rule, array $answers): bool
    {
        $conditions = is_array($rule['conditions'] ?? null) ? $rule['conditions'] : [];
        if (count($conditions) === 0) {
            return false;
        }

        $match = ($rule['match'] ?? 'all') === 'any' ? 'any' : 'all';

        if ($match === 'any') {
            foreach ($conditions as $cond) {
                if (is_array($cond) && $this->evaluateCondition($cond, $answers)) {
                    return true;
                }
            }

            return false;
        }

        foreach ($conditions as $cond) {
            if (! is_array($cond) || ! $this->evaluateCondition($cond, $answers)) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param  array<string, mixed>  $cond
     * @param  array<string, mixed>  $answers
     */
    private function evaluateCondition(array $cond, array $answers): bool
    {
        $varCode = is_string($cond['variable_code'] ?? null) ? $cond['variable_code'] : '';
        $operator = is_string($cond['operator'] ?? null) ? $cond['operator'] : 'eq';
        $actual = $answers[$varCode] ?? null;
        $target = $cond['value'] ?? null;

        return match ($operator) {
            'answered' => ! $this->isEmptyValue($actual),
            'empty' => $this->isEmptyValue($actual),
            'eq' => ! $this->isEmptyValue($actual) && (string) $actual === (string) ($target ?? ''),
            'neq' => $this->isEmptyValue($actual) || (string) $actual !== (string) ($target ?? ''),
            'gt' => ! $this->isEmptyValue($actual) && (float) $actual > (float) $target,
            'gte' => ! $this->isEmptyValue($actual) && (float) $actual >= (float) $target,
            'lt' => ! $this->isEmptyValue($actual) && (float) $actual < (float) $target,
            'lte' => ! $this->isEmptyValue($actual) && (float) $actual <= (float) $target,
            'in' => ! $this->isEmptyValue($actual) && in_array((string) $actual, $this->normalizeTargetList($target), true),
            'not_in' => $this->isEmptyValue($actual) || ! in_array((string) $actual, $this->normalizeTargetList($target), true),
            default => false,
        };
    }

    private function isEmptyValue(mixed $val): bool
    {
        if ($val === null || $val === '') {
            return true;
        }
        if (is_array($val)) {
            return count($val) === 0;
        }

        return false;
    }

    /**
     * @return list<string>
     */
    private function normalizeTargetList(mixed $target): array
    {
        if (is_array($target)) {
            return array_values(array_map(fn (mixed $v): string => (string) $v, $target));
        }

        return array_map('trim', explode(',', (string) ($target ?? '')));
    }
}
