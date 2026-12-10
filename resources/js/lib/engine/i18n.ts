import { type InstrumentSchema, type LocaleTranslation, type SchemaBlock } from '@/types/schema';

function localizeBlocks(blocks: readonly SchemaBlock[], tr: LocaleTranslation): SchemaBlock[] {
    return blocks.map((block) => {
        const bTr = tr.blocks?.[block.block_id];

        if (block.type === 'content_markdown') {
            return {
                ...block,
                content: bTr?.content && bTr.content.trim() !== '' ? bTr.content : block.content,
            };
        }

        if (block.type === 'content_callout') {
            return {
                ...block,
                title: bTr?.title && bTr.title.trim() !== '' ? bTr.title : block.title,
                content: bTr?.content && bTr.content.trim() !== '' ? bTr.content : block.content,
            };
        }

        if (block.type === 'page_break') {
            return {
                ...block,
                label: bTr?.label && bTr.label.trim() !== '' ? bTr.label : block.label,
            };
        }

        if (block.type === 'group') {
            return {
                ...block,
                title: bTr?.title && bTr.title.trim() !== '' ? bTr.title : block.title,
                children: localizeBlocks(block.children, tr),
            };
        }

        if (block.type === 'question_matrix') {
            return {
                ...block,
                label: bTr?.label && bTr.label.trim() !== '' ? bTr.label : block.label,
                help_text: bTr?.help_text && bTr.help_text.trim() !== '' ? bTr.help_text : block.help_text,
                columns: block.columns.map((c) => ({
                    ...c,
                    label: tr.columns?.[c.id] && tr.columns[c.id].trim() !== '' ? tr.columns[c.id] : c.label,
                })),
                rows: block.rows.map((r) => ({
                    ...r,
                    label: tr.rows?.[r.id] && tr.rows[r.id].trim() !== '' ? tr.rows[r.id] : r.label,
                })),
            };
        }

        return {
            ...block,
            label: bTr?.label && bTr.label.trim() !== '' ? bTr.label : block.label,
            help_text: bTr?.help_text && bTr.help_text.trim() !== '' ? bTr.help_text : block.help_text,
            options: block.options?.map((o) => ({
                ...o,
                label: tr.options?.[o.id] && tr.options[o.id].trim() !== '' ? tr.options[o.id] : o.label,
            })),
        };
    });
}

export function localizeSchema(schema: InstrumentSchema, locale: string): InstrumentSchema {
    const defaultLocale = schema.default_locale ?? 'es';
    if (!locale || locale === defaultLocale) {
        return schema;
    }

    const tr = schema.translations?.[locale];
    if (!tr) {
        return schema;
    }

    return {
        ...schema,
        blocks: localizeBlocks(schema.blocks ?? [], tr),
    };
}
