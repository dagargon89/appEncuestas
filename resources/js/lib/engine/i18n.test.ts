import { localizeSchema } from '@/lib/engine/i18n';
import { type BaseQuestionBlock, type InstrumentSchema } from '@/types/schema';
import { describe, expect, it } from 'vitest';

describe('RF-15: Capa paralela de traducciones i18n', () => {
    const schema: InstrumentSchema = {
        schema_version: '1.0',
        default_locale: 'es',
        available_locales: ['es', 'en'],
        meta: {},
        dimensions: [],
        variables: [],
        logic: [],
        blocks: [
            {
                block_id: 'b1',
                type: 'question_likert',
                label: 'Me siento agotado',
                help_text: 'Selecciona una opción',
                required: true,
                clear_value_on_hide: true,
                variable_code: 'BURN_01',
                dimension_code: null,
                is_reversed: false,
                weight: 1,
                options: [
                    { id: 'o1', label: 'Nunca', numeric_value: 1 },
                    { id: 'o5', label: 'Siempre', numeric_value: 5 },
                ],
            },
        ],
        translations: {
            en: {
                blocks: { b1: { label: 'I feel exhausted' } },
                options: { o1: 'Never', o5: 'Always' },
            },
        },
    };

    it('aplica traducciones para el idioma solicitado con fallback al idioma base', () => {
        const en = localizeSchema(schema, 'en');
        const q = en.blocks[0] as BaseQuestionBlock;

        expect(q.label).toBe('I feel exhausted');
        // help_text no tiene traducción en "en" -> fallback a "es"
        expect(q.help_text).toBe('Selecciona una opción');
        expect(q.options?.[0].label).toBe('Never');
        expect(q.options?.[1].label).toBe('Always');
        // variable_code intacto
        expect(q.variable_code).toBe('BURN_01');
    });

    it('devuelve el esquema original para el idioma base', () => {
        const es = localizeSchema(schema, 'es');
        expect((es.blocks[0] as BaseQuestionBlock).label).toBe('Me siento agotado');
    });
});
