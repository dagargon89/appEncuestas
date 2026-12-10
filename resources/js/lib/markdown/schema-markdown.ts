import { generateUuid } from '@/components/editor/extensions/unique-block-id';
import { type SchemaBlock } from '@/types/schema';

const CANONICAL_TO_TAG: Record<string, string> = {
    question_short_text: 'short_text',
    question_long_text: 'long_text',
    question_number: 'number',
    question_single_choice: 'single_choice',
    question_multi_choice: 'multi_choice',
    question_likert: 'likert',
    question_matrix: 'matrix',
    question_file: 'file',
    question_consent: 'consent',
    question_dropdown: 'dropdown',
    question_date: 'date',
    question_email: 'email',
    question_phone: 'phone',
    question_boolean: 'boolean',
    question_nps: 'nps',
    question_rating: 'rating',
    question_slider: 'slider',
    question_ranking: 'ranking',
    question_url: 'url',
    question_signature: 'signature',
    hidden_field: 'hidden',
    content_callout: 'callout',
};

const TAG_TO_TIPTAP: Record<string, string> = {
    short_text: 'questionShortText',
    long_text: 'questionLongText',
    number: 'questionNumber',
    single_choice: 'questionSingleChoice',
    multi_choice: 'questionMultiChoice',
    likert: 'questionLikert',
    matrix: 'questionMatrix',
    file: 'questionFile',
    consent: 'questionConsent',
    dropdown: 'questionDropdown',
    date: 'questionDate',
    email: 'questionEmail',
    phone: 'questionPhone',
    boolean: 'questionBoolean',
    nps: 'questionNps',
    rating: 'questionRating',
    slider: 'questionSlider',
    ranking: 'questionRanking',
    url: 'questionUrl',
    signature: 'questionSignature',
    hidden: 'hiddenField',
    callout: 'contentCallout',
};

function serializeBlock(block: SchemaBlock): string {
    if (block.type === 'content_markdown') {
        return block.content;
    }

    if (block.type === 'content_callout') {
        return `:::callout [id=${block.block_id} tone=${block.tone}]\n${block.title}\n${block.content}\n:::`;
    }

    if (block.type === 'page_break') {
        return `--- page_break: ${block.label} ---`;
    }

    if (block.type === 'group') {
        const header = `::::group [${block.randomize_children ? 'randomize' : 'fixed'}] ${block.title}`;
        const inner = block.children.map(serializeBlock).join('\n\n');
        return `${header}\n${inner}\n::::`;
    }

    if (block.type === 'question_matrix') {
        const cols = block.columns.map((c) => `${c.numeric_value}=${c.label}`).join(' | ');
        const rows = block.rows
            .map((r) => {
                const meta = [r.variable_code, r.dimension_code ? `dim=${r.dimension_code}` : '', r.is_reversed ? 'reversed' : '']
                    .filter(Boolean)
                    .join(' ');
                return `- [${meta}] ${r.label}`;
            })
            .join('\n');
        return `:::matrix [id=${block.block_id}${block.required ? ' required' : ''}]\n${block.label}\ncols: ${cols}\n${rows}\n:::`;
    }

    const tag = CANONICAL_TO_TAG[block.type] ?? 'short_text';
    const meta = [
        block.variable_code,
        `id=${block.block_id}`,
        block.dimension_code ? `dim=${block.dimension_code}` : '',
        block.is_reversed ? 'reversed' : '',
        block.required ? 'required' : '',
    ]
        .filter(Boolean)
        .join(' ');

    const lines = [`:::${tag} [${meta}]`, block.label];
    if (block.help_text) {
        lines.push(`help: ${block.help_text}`);
    }
    if (block.options && block.options.length > 0) {
        for (const opt of block.options) {
            lines.push(`- ${opt.numeric_value}=${opt.label}`);
        }
    }
    lines.push(':::');

    return lines.join('\n');
}

export function schemaToMarkdown(blocks: readonly SchemaBlock[]): string {
    return blocks.map(serializeBlock).join('\n\n');
}

function parseMetaTokens(raw: string): {
    variable_code: string;
    block_id: string;
    dimension_code: string | null;
    is_reversed: boolean;
    required: boolean;
} {
    const tokens = raw.trim().split(/\s+/).filter(Boolean);
    let variableCode = '';
    let blockId = generateUuid();
    let dimensionCode: string | null = null;
    let isReversed = false;
    let required = false;

    for (const token of tokens) {
        if (token.startsWith('id=')) {
            blockId = token.slice(3);
        } else if (token.startsWith('dim=')) {
            dimensionCode = token.slice(4) || null;
        } else if (token === 'reversed') {
            isReversed = true;
        } else if (token === 'required') {
            required = true;
        } else if (!variableCode) {
            variableCode = token;
        }
    }

    return { variable_code: variableCode, block_id: blockId, dimension_code: dimensionCode, is_reversed: isReversed, required };
}

function parseBlockLines(lines: string[], start: number, stopAtGroupEnd: boolean): { nodes: Record<string, unknown>[]; nextIndex: number } {
    const nodes: Record<string, unknown>[] = [];
    let i = start;

    while (i < lines.length) {
        const line = lines[i].trimEnd();

        if (stopAtGroupEnd && line.trim() === '::::') {
            return { nodes, nextIndex: i + 1 };
        }

        if (line.trim() === '') {
            i++;
            continue;
        }

        const pageMatch = /^---\s*page_break(?::\s*(.+?))?\s*---$/.exec(line.trim());
        if (pageMatch) {
            nodes.push({
                type: 'pageBreak',
                attrs: { block_id: generateUuid(), label: (pageMatch[1] ?? 'Nueva página').trim() },
            });
            i++;
            continue;
        }

        const groupMatch = /^::::group\s+\[(randomize|fixed)\]\s*(.*)$/.exec(line.trim());
        if (groupMatch) {
            const inner = parseBlockLines(lines, i + 1, true);
            nodes.push({
                type: 'questionGroup',
                attrs: {
                    block_id: generateUuid(),
                    title: groupMatch[2].trim() || 'Grupo de preguntas',
                    randomize_children: groupMatch[1] === 'randomize',
                },
                content: inner.nodes.length > 0 ? inner.nodes : [{ type: 'paragraph' }],
            });
            i = inner.nextIndex;
            continue;
        }

        const directiveMatch = /^:::([a-z_]+)\s*(?:\[([^\]]*)\])?$/.exec(line.trim());
        if (directiveMatch && TAG_TO_TIPTAP[directiveMatch[1]]) {
            const tag = directiveMatch[1];
            const meta = parseMetaTokens(directiveMatch[2] ?? '');
            const body: string[] = [];
            i++;
            while (i < lines.length && lines[i].trim() !== ':::') {
                body.push(lines[i]);
                i++;
            }
            if (i < lines.length && lines[i].trim() === ':::') {
                i++;
            }

            if (tag === 'matrix') {
                const label = body[0]?.trim() || 'Matriz';
                const colsLine = body.find((l) => l.trim().startsWith('cols:')) ?? '';
                const columns = colsLine
                    .replace(/^\s*cols:\s*/, '')
                    .split('|')
                    .map((seg, idx) => {
                        const [numStr, lbl] = seg.trim().split('=');
                        return {
                            id: generateUuid(),
                            label: (lbl ?? numStr ?? `Col ${idx + 1}`).trim(),
                            numeric_value: Number.isNaN(Number(numStr)) ? idx + 1 : Number(numStr),
                        };
                    })
                    .filter((c) => c.label !== '');

                const rows = body
                    .filter((l) => l.trim().startsWith('- '))
                    .map((l, idx) => {
                        const rowMatch = /^-\s+\[([^\]]+)\]\s*(.*)$/.exec(l.trim());
                        const rMeta = parseMetaTokens(rowMatch?.[1] ?? `MTX_${idx + 1}`);
                        return {
                            id: generateUuid(),
                            label: (rowMatch?.[2] ?? l.trim().slice(2)).trim(),
                            variable_code: rMeta.variable_code || `MTX_${idx + 1}`,
                            dimension_code: rMeta.dimension_code,
                            is_reversed: rMeta.is_reversed,
                            weight: 1,
                        };
                    });

                nodes.push({
                    type: 'questionMatrix',
                    attrs: {
                        block_id: meta.block_id,
                        label,
                        required: meta.required,
                        clear_value_on_hide: true,
                        columns,
                        rows,
                    },
                });
                continue;
            }

            const label = body[0]?.trim() || 'Pregunta';
            const helpLine = body.find((l) => l.trim().startsWith('help:'));
            const helpText = helpLine ? helpLine.trim().slice(5).trim() : '';
            const options = body
                .filter((l) => l.trim().startsWith('- '))
                .map((l, idx) => {
                    const content = l.trim().slice(2).trim();
                    const eqIdx = content.indexOf('=');
                    if (eqIdx > 0) {
                        const num = Number(content.slice(0, eqIdx).trim());
                        return {
                            id: generateUuid(),
                            label: content.slice(eqIdx + 1).trim(),
                            numeric_value: Number.isNaN(num) ? idx + 1 : num,
                        };
                    }
                    return { id: generateUuid(), label: content, numeric_value: idx + 1 };
                });

            const attrs: Record<string, unknown> = {
                block_id: meta.block_id,
                label,
                help_text: helpText,
                variable_code: meta.variable_code,
                dimension_code: meta.dimension_code,
                is_reversed: meta.is_reversed,
                required: meta.required,
                clear_value_on_hide: true,
                weight: 1,
            };
            if (options.length > 0) {
                attrs.options = options;
            }

            nodes.push({
                type: TAG_TO_TIPTAP[tag],
                attrs,
            });
            continue;
        }

        const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line.trim());
        if (headingMatch) {
            nodes.push({
                type: 'heading',
                attrs: { level: headingMatch[1].length },
                content: [{ type: 'text', text: headingMatch[2] }],
            });
            i++;
            continue;
        }

        nodes.push({
            type: 'paragraph',
            content: [{ type: 'text', text: line }],
        });
        i++;
    }

    return { nodes, nextIndex: i };
}

export function markdownToEditorDoc(markdown: string): Record<string, unknown> {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const { nodes } = parseBlockLines(lines, 0, false);

    return {
        type: 'doc',
        content: nodes.length > 0 ? nodes : [{ type: 'paragraph' }],
    };
}
