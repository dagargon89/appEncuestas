import { markdownToEditorDoc, schemaToMarkdown } from '@/lib/markdown/schema-markdown';
import { type SchemaBlock } from '@/types/schema';
import { describe, expect, it } from 'vitest';

describe('Editor bidireccional Markdown ↔ Tiptap (v2)', () => {
    it('serializa y vuelve a parsear bloques Likert invertidos, matrices, grupos y saltos de página', () => {
        const blocks: SchemaBlock[] = [
            {
                block_id: '11111111-1111-4111-8111-111111111111',
                type: 'content_markdown',
                content: '## Introducción',
            },
            {
                block_id: '22222222-2222-4222-8222-222222222222',
                type: 'question_likert',
                label: 'Me siento con energía',
                help_text: 'Escala 1-5',
                required: true,
                clear_value_on_hide: true,
                variable_code: 'BURN_02_INV',
                dimension_code: 'DIM_BURNOUT',
                is_reversed: true,
                weight: 1,
                options: [
                    { id: 'o1', label: 'Nunca', numeric_value: 1 },
                    { id: 'o5', label: 'Siempre', numeric_value: 5 },
                ],
            },
            {
                block_id: '33333333-3333-4333-8333-333333333333',
                type: 'page_break',
                label: 'Sección 2',
            },
            {
                block_id: '44444444-4444-4444-8444-444444444444',
                type: 'group',
                title: 'Grupo aleatorio',
                randomize_children: true,
                children: [
                    {
                        block_id: '55555555-5555-4555-8555-555555555555',
                        type: 'question_short_text',
                        label: 'Área',
                        help_text: '',
                        required: false,
                        clear_value_on_hide: true,
                        variable_code: 'AREA',
                        dimension_code: null,
                        is_reversed: false,
                        weight: 1,
                    },
                ],
            },
        ];

        const md = schemaToMarkdown(blocks);
        expect(md).toContain(':::likert [BURN_02_INV');
        expect(md).toContain('dim=DIM_BURNOUT reversed required');
        expect(md).toContain('--- page_break: Sección 2 ---');
        expect(md).toContain('::::group [randomize] Grupo aleatorio');

        const doc = markdownToEditorDoc(md) as { type: string; content: { type: string; attrs?: Record<string, unknown> }[] };
        expect(doc.type).toBe('doc');
        expect(doc.content).toHaveLength(4);
        expect(doc.content[0].type).toBe('heading');
        expect(doc.content[1].type).toBe('questionLikert');
        expect(doc.content[1].attrs?.variable_code).toBe('BURN_02_INV');
        expect(doc.content[1].attrs?.is_reversed).toBe(true);
        expect(doc.content[1].attrs?.dimension_code).toBe('DIM_BURNOUT');
        expect(doc.content[2].type).toBe('pageBreak');
        expect(doc.content[3].type).toBe('questionGroup');
        expect(doc.content[3].attrs?.randomize_children).toBe(true);
    });
});
