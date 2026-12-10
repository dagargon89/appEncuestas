import { type InstrumentSchema, type LogicCondition, type LogicRule, type SchemaBlock } from '@/types/schema';

export type AnswersMap = Record<string, unknown>;

export interface LogicEvaluationResult {
    visibleBlockIds: Set<string>;
    effectiveAnswersRaw: AnswersMap;
}

function isEmptyValue(val: unknown): boolean {
    if (val === null || val === undefined || val === '') return true;
    if (Array.isArray(val)) return val.length === 0;
    return false;
}

function evaluateCondition(cond: LogicCondition, answers: AnswersMap): boolean {
    const actual = answers[cond.variable_code];
    const target = cond.value;

    switch (cond.operator) {
        case 'answered':
            return !isEmptyValue(actual);
        case 'empty':
            return isEmptyValue(actual);
        case 'eq':
            if (isEmptyValue(actual)) return false;
            return String(actual) === String(target ?? '');
        case 'neq':
            if (isEmptyValue(actual)) return true;
            return String(actual) !== String(target ?? '');
        case 'gt':
            return !isEmptyValue(actual) && Number(actual) > Number(target);
        case 'gte':
            return !isEmptyValue(actual) && Number(actual) >= Number(target);
        case 'lt':
            return !isEmptyValue(actual) && Number(actual) < Number(target);
        case 'lte':
            return !isEmptyValue(actual) && Number(actual) <= Number(target);
        case 'in': {
            if (isEmptyValue(actual)) return false;
            const list = Array.isArray(target) ? target.map(String) : String(target ?? '').split(',').map((s) => s.trim());
            return list.includes(String(actual));
        }
        case 'not_in': {
            if (isEmptyValue(actual)) return true;
            const list = Array.isArray(target) ? target.map(String) : String(target ?? '').split(',').map((s) => s.trim());
            return !list.includes(String(actual));
        }
        default:
            return false;
    }
}

function evaluateRule(rule: LogicRule, answers: AnswersMap): boolean {
    if (rule.conditions.length === 0) return false;
    if (rule.match === 'any') {
        return rule.conditions.some((c) => evaluateCondition(c, answers));
    }
    return rule.conditions.every((c) => evaluateCondition(c, answers));
}

function collectBlocksWithVariables(
    blocks: readonly SchemaBlock[],
    rulesByTarget: Map<string, LogicRule[]>,
    answers: AnswersMap,
    visible: Set<string>,
    hiddenClearableVars: Set<string>,
    parentVisible: boolean,
    defaultClearOnHide: boolean,
): void {
    for (const block of blocks) {
        let isVisible = parentVisible;

        if (isVisible) {
            const rules = rulesByTarget.get(block.block_id) ?? [];
            const showRules = rules.filter((r) => r.action === 'show');
            const hideRules = rules.filter((r) => r.action === 'hide');

            if (showRules.length > 0) {
                isVisible = showRules.some((r) => evaluateRule(r, answers));
            }
            if (isVisible && hideRules.some((r) => evaluateRule(r, answers))) {
                isVisible = false;
            }
        }

        if (isVisible) {
            visible.add(block.block_id);
        }

        if (block.type === 'group') {
            collectBlocksWithVariables(
                block.children,
                rulesByTarget,
                answers,
                visible,
                hiddenClearableVars,
                isVisible,
                defaultClearOnHide,
            );
            continue;
        }

        if (
            !isVisible &&
            block.type !== 'content_markdown' &&
            block.type !== 'content_callout' &&
            block.type !== 'page_break'
        ) {
            const shouldClear = block.clear_value_on_hide ?? defaultClearOnHide;
            if (shouldClear) {
                if (block.type === 'question_matrix') {
                    for (const row of block.rows) {
                        hiddenClearableVars.add(row.variable_code);
                    }
                } else {
                    hiddenClearableVars.add(block.variable_code);
                }
            }
        }
    }
}

export function evaluateLogic(
    schema: InstrumentSchema,
    answersRaw: AnswersMap,
    defaultClearOnHide = true,
): LogicEvaluationResult {
    const rulesByTarget = new Map<string, LogicRule[]>();
    for (const rule of schema.logic ?? []) {
        const list = rulesByTarget.get(rule.target_block_id) ?? [];
        list.push(rule);
        rulesByTarget.set(rule.target_block_id, list);
    }

    let currentAnswers: AnswersMap = { ...answersRaw };
    let visibleBlockIds = new Set<string>();

    // Punto fijo (máximo 10 iteraciones para reglas encadenadas)
    for (let iter = 0; iter < 10; iter++) {
        visibleBlockIds = new Set<string>();
        const hiddenClearableVars = new Set<string>();

        collectBlocksWithVariables(
            schema.blocks ?? [],
            rulesByTarget,
            currentAnswers,
            visibleBlockIds,
            hiddenClearableVars,
            true,
            defaultClearOnHide,
        );

        let changed = false;
        const nextAnswers: AnswersMap = { ...currentAnswers };
        for (const varCode of hiddenClearableVars) {
            if (varCode in nextAnswers) {
                delete nextAnswers[varCode];
                changed = true;
            }
        }

        currentAnswers = nextAnswers;
        if (!changed) break;
    }

    return {
        visibleBlockIds,
        effectiveAnswersRaw: currentAnswers,
    };
}
