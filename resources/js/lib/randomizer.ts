import { type SchemaBlock } from '@/types/schema';

function hashSeed(seed: string): number {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
        hash ^= seed.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

function mulberry32(initialSeed: number): () => number {
    let a = initialSeed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function shuffleWithSeed<T>(items: readonly T[], seed: string): T[] {
    const result = [...items];
    const rand = mulberry32(hashSeed(seed));

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}

export function resolveDisplayBlocks(blocks: readonly SchemaBlock[], sessionSeed: string): SchemaBlock[] {
    return blocks.map((block) => {
        if (block.type !== 'group') {
            return block;
        }

        const resolvedChildren = resolveDisplayBlocks(block.children, sessionSeed);
        const orderedChildren = block.randomize_children
            ? shuffleWithSeed(resolvedChildren, `${sessionSeed}:${block.block_id}`)
            : resolvedChildren;

        return {
            ...block,
            children: orderedChildren,
        };
    });
}
