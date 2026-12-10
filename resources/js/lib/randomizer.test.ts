import { resolveDisplayBlocks, shuffleWithSeed } from '@/lib/randomizer';
import { type GroupBlock, type SchemaBlock } from '@/types/schema';
import { describe, expect, it } from 'vitest';

function makeLikert(id: string, code: string): SchemaBlock {
    return {
        block_id: id,
        type: 'question_likert',
        label: `Pregunta ${code}`,
        help_text: '',
        required: false,
        clear_value_on_hide: true,
        variable_code: code,
        dimension_code: null,
        is_reversed: false,
        weight: 1,
    };
}

describe('CP-03: Aleatorización determinística de grupos', () => {
    it('permuta el orden de los hijos cuando randomize_children es true y preserva todos los ítems', () => {
        const group: GroupBlock = {
            block_id: 'grp-001',
            type: 'group',
            title: 'Grupo A',
            randomize_children: true,
            children: [
                makeLikert('b1', 'Q1'),
                makeLikert('b2', 'Q2'),
                makeLikert('b3', 'Q3'),
                makeLikert('b4', 'Q4'),
                makeLikert('b5', 'Q5'),
            ],
        };

        const run1 = resolveDisplayBlocks([group], 'session-alpha')[0] as GroupBlock;
        const run1Repeat = resolveDisplayBlocks([group], 'session-alpha')[0] as GroupBlock;
        const orders = new Set<string>();

        for (let i = 0; i < 10; i++) {
            const res = resolveDisplayBlocks([group], `session-${i}`)[0] as GroupBlock;
            orders.add(res.children.map((c) => c.block_id).join(','));
        }

        // Misma semilla -> mismo orden (estable al recargar sesión)
        expect(run1.children.map((c) => c.block_id)).toEqual(run1Repeat.children.map((c) => c.block_id));
        // Preserva exactamente los 5 hijos
        expect([...run1.children.map((c) => c.block_id)].sort()).toEqual(['b1', 'b2', 'b3', 'b4', 'b5']);
        // Distintas semillas producen distintas permutaciones
        expect(orders.size).toBeGreaterThan(1);
    });

    it('mantiene el orden fijo cuando randomize_children es false', () => {
        const group: GroupBlock = {
            block_id: 'grp-002',
            type: 'group',
            title: 'Grupo Fijo',
            randomize_children: false,
            children: [makeLikert('b1', 'Q1'), makeLikert('b2', 'Q2'), makeLikert('b3', 'Q3')],
        };

        const resolved = resolveDisplayBlocks([group], 'any-seed')[0] as GroupBlock;
        expect(resolved.children.map((c) => c.block_id)).toEqual(['b1', 'b2', 'b3']);
    });

    it('no muta el arreglo original en shuffleWithSeed', () => {
        const original = ['a', 'b', 'c', 'd'];
        const shuffled = shuffleWithSeed(original, 'seed-123');
        expect(original).toEqual(['a', 'b', 'c', 'd']);
        expect([...shuffled].sort()).toEqual(['a', 'b', 'c', 'd']);
    });
});
