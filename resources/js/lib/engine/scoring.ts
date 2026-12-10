import { type ChoiceOption, type InstrumentSchema, type SchemaBlock } from '@/types/schema';
import { evaluateLogic, type AnswersMap } from './logic';

export interface EngineEvaluationResult {
    visibleBlockIds: string[];
    effectiveAnswersRaw: AnswersMap;
    answersCoded: Record<string, unknown>;
    computedScores: Record<string, number>;
}

function roundScore(val: number): number {
    return Math.round(val * 10000) / 10000;
}

function resolveOptionNumericValue(raw: unknown, options: readonly ChoiceOption[]): number | null {
    if (raw === null || raw === undefined || raw === '') return null;
    if (typeof raw === 'number' && !Number.isNaN(raw)) return raw;
    const asNum = Number(raw);
    if (!Number.isNaN(asNum) && String(raw).trim() !== '') {
        return asNum;
    }
    const found = options.find((o) => o.id === String(raw) || o.label === String(raw));
    return found ? found.numeric_value : null;
}

function applyReverse(val: number, scaleValues: number[], isReversed: boolean): number {
    if (!isReversed || scaleValues.length === 0) return val;
    const minVal = Math.min(...scaleValues);
    const maxVal = Math.max(...scaleValues);
    return maxVal + minVal - val;
}

function codeBlocks(
    blocks: readonly SchemaBlock[],
    visibleBlockIds: Set<string>,
    answersRaw: AnswersMap,
    answersCoded: Record<string, unknown>,
    dimensionItems: Map<string, { value: number; weight: number }[]>,
): void {
    for (const block of blocks) {
        if (!visibleBlockIds.has(block.block_id)) continue;

        if (block.type === 'group') {
            codeBlocks(block.children, visibleBlockIds, answersRaw, answersCoded, dimensionItems);
            continue;
        }

        if (block.type === 'content_markdown' || block.type === 'content_callout' || block.type === 'page_break') {
            continue;
        }

        if (block.type === 'question_matrix') {
            const scaleValues = block.columns.map((c) => c.numeric_value);
            for (const row of block.rows) {
                if (!(row.variable_code in answersRaw)) continue;
                const numeric = resolveOptionNumericValue(answersRaw[row.variable_code], block.columns);
                if (numeric === null) continue;
                const coded = applyReverse(numeric, scaleValues, row.is_reversed);
                answersCoded[row.variable_code] = coded;
                if (row.dimension_code) {
                    const list = dimensionItems.get(row.dimension_code) ?? [];
                    list.push({ value: coded, weight: row.weight ?? 1 });
                    dimensionItems.set(row.dimension_code, list);
                }
            }
            continue;
        }

        if (!(block.variable_code in answersRaw)) continue;
        const raw = answersRaw[block.variable_code];
        if (raw === null || raw === undefined || raw === '') continue;

        if (
            block.type === 'question_likert' ||
            block.type === 'question_single_choice' ||
            block.type === 'question_dropdown'
        ) {
            const options = block.options ?? [];
            const numeric = resolveOptionNumericValue(raw, options);
            if (numeric === null) continue;
            const coded = applyReverse(
                numeric,
                options.map((o) => o.numeric_value),
                block.is_reversed,
            );
            answersCoded[block.variable_code] = coded;
            if (block.dimension_code) {
                const list = dimensionItems.get(block.dimension_code) ?? [];
                list.push({ value: coded, weight: block.weight ?? 1 });
                dimensionItems.set(block.dimension_code, list);
            }
            continue;
        }

        if (block.type === 'question_boolean' || block.type === 'question_consent') {
            const boolVal =
                typeof raw === 'boolean'
                    ? raw
                    : ['1', 'true', 'yes', 'si', 'sí'].includes(String(raw).toLowerCase());
            const numeric = boolVal ? 1 : 0;
            const coded =
                block.type === 'question_boolean'
                    ? applyReverse(numeric, [0, 1], block.is_reversed)
                    : numeric;
            answersCoded[block.variable_code] = coded;
            if (block.dimension_code) {
                const list = dimensionItems.get(block.dimension_code) ?? [];
                list.push({ value: coded, weight: block.weight ?? 1 });
                dimensionItems.set(block.dimension_code, list);
            }
            continue;
        }

        if (block.type === 'question_nps' || block.type === 'question_rating' || block.type === 'question_slider') {
            const num = Number(raw);
            if (Number.isNaN(num)) continue;
            const minVal =
                typeof block.min === 'number'
                    ? block.min
                    : block.type === 'question_rating'
                      ? 1
                      : 0;
            const maxVal =
                typeof block.max === 'number'
                    ? block.max
                    : block.type === 'question_nps'
                      ? 10
                      : block.type === 'question_rating'
                        ? 5
                        : 100;
            const coded = applyReverse(num, [minVal, maxVal], block.is_reversed);
            answersCoded[block.variable_code] = coded;
            if (block.dimension_code) {
                const list = dimensionItems.get(block.dimension_code) ?? [];
                list.push({ value: coded, weight: block.weight ?? 1 });
                dimensionItems.set(block.dimension_code, list);
            }
            continue;
        }

        if (block.type === 'question_number') {
            const num = Number(raw);
            if (Number.isNaN(num)) continue;
            answersCoded[block.variable_code] = num;
            if (block.dimension_code) {
                const list = dimensionItems.get(block.dimension_code) ?? [];
                list.push({ value: num, weight: block.weight ?? 1 });
                dimensionItems.set(block.dimension_code, list);
            }
            continue;
        }

        answersCoded[block.variable_code] = raw;
    }
}

export function evaluateInstrument(
    schema: InstrumentSchema,
    answersRaw: AnswersMap,
    defaultClearOnHide = true,
): EngineEvaluationResult {
    const { visibleBlockIds, effectiveAnswersRaw } = evaluateLogic(schema, answersRaw, defaultClearOnHide);
    const answersCoded: Record<string, unknown> = {};
    const dimensionItems = new Map<string, { value: number; weight: number }[]>();

    codeBlocks(schema.blocks ?? [], visibleBlockIds, effectiveAnswersRaw, answersCoded, dimensionItems);

    const computedScores: Record<string, number> = {};
    for (const dim of schema.dimensions ?? []) {
        const items = dimensionItems.get(dim.code);
        if (!items || items.length === 0) continue;

        const weightedSum = items.reduce((acc, item) => acc + item.value * item.weight, 0);
        if (dim.aggregation === 'sum') {
            computedScores[dim.code] = roundScore(weightedSum);
        } else {
            const totalWeight = items.reduce((acc, item) => acc + item.weight, 0);
            computedScores[dim.code] = totalWeight > 0 ? roundScore(weightedSum / totalWeight) : 0;
        }
    }

    return {
        visibleBlockIds: Array.from(visibleBlockIds),
        effectiveAnswersRaw,
        answersCoded,
        computedScores,
    };
}
