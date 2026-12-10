import { resolvePiping } from '@/lib/engine/piping';
import { evaluateInstrument } from '@/lib/engine/scoring';
import { type InstrumentSchema, type SchemaBlock } from '@/types/schema';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface EngineFixture {
    name: string;
    schema: InstrumentSchema;
    answers_raw: Record<string, unknown>;
    expected: {
        visible_block_ids: string[];
        effective_answers_raw: Record<string, unknown>;
        answers_coded: Record<string, unknown>;
        computed_scores: Record<string, number>;
    };
}

const fixturesDir = resolve(__dirname, '../../../../tests/fixtures/engine');
const fixtureFiles = readdirSync(fixturesDir).filter((f) => f.endsWith('.json'));

describe('EngineFixtures (Paridad TS ↔ PHP: CP-04 y CP-05)', () => {
    for (const file of fixtureFiles) {
        const fixture = JSON.parse(readFileSync(resolve(fixturesDir, file), 'utf-8')) as EngineFixture;

        it(`${file} — ${fixture.name}`, () => {
            const result = evaluateInstrument(fixture.schema, fixture.answers_raw);

            expect(result.visibleBlockIds).toEqual(fixture.expected.visible_block_ids);
            expect(result.effectiveAnswersRaw).toEqual(fixture.expected.effective_answers_raw);
            expect(result.answersCoded).toEqual(fixture.expected.answers_coded);
            expect(result.computedScores).toEqual(fixture.expected.computed_scores);
        });
    }
});

describe('Answer Piping con valor de respaldo (RF-05)', () => {
    it('inyecta respuestas previas, parámetros URL y usa respaldo cuando falta valor', () => {
        const tpl = 'Hola {{NOMBRE | participante}}, ola {{url.wave | base}}, área {{AREA | sin definir}}.';
        expect(resolvePiping(tpl, { NOMBRE: 'Ana' }, { wave: 'post-test' })).toBe(
            'Hola Ana, ola post-test, área sin definir.',
        );
        expect(resolvePiping(tpl, {}, {})).toBe('Hola participante, ola base, área sin definir.');
    });
});

describe('RNF-02: Rendimiento del motor lógico y scoring', () => {
    it('evalúa un instrumento de 50 bloques con reglas condicionales en <= 50 ms', () => {
        const blocks: SchemaBlock[] = [];
        const answers: Record<string, unknown> = {};

        for (let i = 1; i <= 50; i++) {
            const code = `ITEM_${i}`;
            blocks.push({
                block_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
                type: 'question_likert',
                label: `Pregunta ${i}`,
                help_text: '',
                required: false,
                clear_value_on_hide: true,
                variable_code: code,
                dimension_code: i % 2 === 0 ? 'DIM_A' : 'DIM_B',
                is_reversed: i % 5 === 0,
                weight: 1,
                options: [
                    { id: '1', label: '1', numeric_value: 1 },
                    { id: '2', label: '2', numeric_value: 2 },
                    { id: '3', label: '3', numeric_value: 3 },
                    { id: '4', label: '4', numeric_value: 4 },
                    { id: '5', label: '5', numeric_value: 5 },
                ],
            });
            answers[code] = (i % 5) + 1;
        }

        const schema: InstrumentSchema = {
            schema_version: '1.0',
            meta: {},
            dimensions: [
                { code: 'DIM_A', name: 'A', description: '', aggregation: 'mean' },
                { code: 'DIM_B', name: 'B', description: '', aggregation: 'sum' },
            ],
            variables: [],
            blocks,
            logic: [
                {
                    id: 'r1',
                    target_block_id: '00000000-0000-4000-8000-000000000050',
                    action: 'show',
                    match: 'all',
                    conditions: [{ variable_code: 'ITEM_1', operator: 'gte', value: 2 }],
                },
            ],
        };

        const start = performance.now();
        const res = evaluateInstrument(schema, answers);
        const elapsedMs = performance.now() - start;

        expect(elapsedMs).toBeLessThanOrEqual(50);
        expect(res.computedScores.DIM_A).toBeGreaterThan(0);
        expect(res.computedScores.DIM_B).toBeGreaterThan(0);
    });

    it('codifica y calcula dimensiones para los nuevos bloques (dropdown, boolean, consent, nps, rating, slider, hidden, callout)', () => {
        const schema: InstrumentSchema = {
            schema_version: '1.0',
            meta: {},
            dimensions: [{ code: 'CX', name: 'Experiencia', description: '', aggregation: 'sum' }],
            variables: [],
            logic: [],
            blocks: [
                {
                    block_id: 'b-callout',
                    type: 'content_callout',
                    tone: 'info',
                    title: 'Aviso',
                    content: 'Instrucciones',
                },
                {
                    block_id: 'b-consent',
                    type: 'question_consent',
                    label: 'Consentimiento',
                    help_text: '',
                    required: true,
                    clear_value_on_hide: true,
                    variable_code: 'CONSENT',
                    dimension_code: null,
                    is_reversed: false,
                    weight: 1,
                },
                {
                    block_id: 'b-dropdown',
                    type: 'question_dropdown',
                    label: 'Área',
                    help_text: '',
                    required: false,
                    clear_value_on_hide: true,
                    variable_code: 'AREA',
                    dimension_code: 'CX',
                    is_reversed: false,
                    weight: 1,
                    options: [
                        { id: 'o1', label: 'A', numeric_value: 2 },
                        { id: 'o2', label: 'B', numeric_value: 4 },
                    ],
                },
                {
                    block_id: 'b-bool',
                    type: 'question_boolean',
                    label: '¿Volvería?',
                    help_text: '',
                    required: false,
                    clear_value_on_hide: true,
                    variable_code: 'RECOM',
                    dimension_code: 'CX',
                    is_reversed: false,
                    weight: 1,
                },
                {
                    block_id: 'b-nps',
                    type: 'question_nps',
                    label: 'NPS',
                    help_text: '',
                    required: false,
                    clear_value_on_hide: true,
                    variable_code: 'NPS',
                    dimension_code: 'CX',
                    is_reversed: false,
                    weight: 1,
                    min: 0,
                    max: 10,
                },
                {
                    block_id: 'b-rating',
                    type: 'question_rating',
                    label: 'Estrellas',
                    help_text: '',
                    required: false,
                    clear_value_on_hide: true,
                    variable_code: 'STARS',
                    dimension_code: 'CX',
                    is_reversed: true,
                    weight: 1,
                    min: 1,
                    max: 5,
                },
                {
                    block_id: 'b-slider',
                    type: 'question_slider',
                    label: 'Nivel',
                    help_text: '',
                    required: false,
                    clear_value_on_hide: true,
                    variable_code: 'SLIDER',
                    dimension_code: 'CX',
                    is_reversed: false,
                    weight: 1,
                    min: 0,
                    max: 100,
                },
                {
                    block_id: 'b-hidden',
                    type: 'hidden_field',
                    label: 'UTM',
                    help_text: '',
                    required: false,
                    clear_value_on_hide: true,
                    variable_code: 'UTM_SOURCE',
                    dimension_code: null,
                    is_reversed: false,
                    weight: 1,
                    url_param: 'utm_source',
                },
            ],
        };

        const res = evaluateInstrument(schema, {
            CONSENT: true,
            AREA: 4,
            RECOM: true,
            NPS: 9,
            STARS: 5, // reversed 1..5 => 1
            SLIDER: 50,
            UTM_SOURCE: 'scalegrid',
        });

        expect(res.answersCoded.CONSENT).toBe(1);
        expect(res.answersCoded.AREA).toBe(4);
        expect(res.answersCoded.RECOM).toBe(1);
        expect(res.answersCoded.NPS).toBe(9);
        expect(res.answersCoded.STARS).toBe(1);
        expect(res.answersCoded.SLIDER).toBe(50);
        expect(res.answersCoded.UTM_SOURCE).toBe('scalegrid');
        // CX = 4 + 1 + 9 + 1 + 50 = 65
        expect(res.computedScores.CX).toBe(65);
    });
});
