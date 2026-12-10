import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type LocaleTranslation, type SchemaBlock } from '@/types/schema';
import { Globe, Plus } from 'lucide-react';
import { useState } from 'react';

interface TranslationsPanelProps {
    defaultLocale: string;
    availableLocales: string[];
    translations: Record<string, LocaleTranslation>;
    blocks: SchemaBlock[];
    onChange: (next: {
        default_locale: string;
        available_locales: string[];
        translations: Record<string, LocaleTranslation>;
    }) => void;
}

const PRESET_LOCALES = [
    { code: 'es', label: 'Español (es)' },
    { code: 'en', label: 'English (en)' },
    { code: 'pt', label: 'Português (pt)' },
];

function flattenTranslatableBlocks(blocks: SchemaBlock[]): SchemaBlock[] {
    const out: SchemaBlock[] = [];
    for (const block of blocks) {
        if (block.type === 'page_break') continue;
        out.push(block);
        if (block.type === 'group') {
            out.push(...flattenTranslatableBlocks(block.children));
        }
    }
    return out;
}

export function TranslationsPanel({
    defaultLocale,
    availableLocales,
    translations,
    blocks,
    onChange,
}: TranslationsPanelProps) {
    const [activeLocale, setActiveLocale] = useState<string>(
        availableLocales.find((l) => l !== defaultLocale) ?? 'en',
    );
    const [customLocale, setCustomLocale] = useState('');

    const addLocale = (code: string) => {
        const clean = code.trim().toLowerCase().slice(0, 10);
        if (!clean) return;
        const nextLocales = availableLocales.includes(clean) ? availableLocales : [...availableLocales, clean];
        onChange({
            default_locale: defaultLocale,
            available_locales: nextLocales,
            translations: {
                ...translations,
                [clean]: translations[clean] ?? { blocks: {}, options: {}, rows: {} },
            },
        });
        setActiveLocale(clean);
        setCustomLocale('');
    };

    const updateBlockTranslation = (
        blockId: string,
        field: 'label' | 'help_text' | 'content' | 'title',
        value: string,
    ) => {
        const current = translations[activeLocale] ?? {};
        const currentBlock = current.blocks?.[blockId] ?? {};
        onChange({
            default_locale: defaultLocale,
            available_locales: availableLocales.includes(activeLocale)
                ? availableLocales
                : [...availableLocales, activeLocale],
            translations: {
                ...translations,
                [activeLocale]: {
                    ...current,
                    blocks: {
                        ...(current.blocks ?? {}),
                        [blockId]: {
                            ...currentBlock,
                            [field]: value,
                        },
                    },
                },
            },
        });
    };

    const translatable = flattenTranslatableBlocks(blocks);
    const activeTr = translations[activeLocale] ?? {};

    return (
        <div className="space-y-4 p-4 text-xs">
            <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 font-semibold">
                    <Globe className="h-3.5 w-3.5" />
                    Multi-idioma (RF-15)
                </p>
                <Badge variant="outline">Base: {defaultLocale}</Badge>
            </div>

            <div className="space-y-2">
                <Label className="text-xs">Idiomas activos</Label>
                <div className="flex flex-wrap gap-1.5">
                    {PRESET_LOCALES.filter((p) => p.code !== defaultLocale).map((p) => (
                        <Button
                            key={p.code}
                            type="button"
                            size="sm"
                            variant={activeLocale === p.code && availableLocales.includes(p.code) ? 'default' : 'outline'}
                            className="h-7 px-2 text-[11px]"
                            onClick={() => addLocale(p.code)}
                        >
                            {availableLocales.includes(p.code) ? p.code.toUpperCase() : `+ ${p.code.toUpperCase()}`}
                        </Button>
                    ))}
                </div>
                <div className="flex gap-1.5">
                    <Input
                        value={customLocale}
                        onChange={(e) => setCustomLocale(e.target.value)}
                        placeholder="Otro código (ej. fr)"
                        className="h-7 text-xs"
                    />
                    <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => addLocale(customLocale)}>
                        <Plus className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>

            {availableLocales.includes(activeLocale) && activeLocale !== defaultLocale ? (
                <div className="space-y-3 border-t pt-3">
                    <p className="font-medium">Traducciones ({activeLocale.toUpperCase()})</p>
                    {translatable.map((block) => (
                        <div key={block.block_id} className="space-y-1.5 rounded-md border p-2">
                            {block.type === 'content_markdown' ? (
                                <>
                                    <p className="text-muted-foreground line-clamp-2">{block.content}</p>
                                    <Input
                                        value={activeTr.blocks?.[block.block_id]?.content ?? ''}
                                        onChange={(e) => updateBlockTranslation(block.block_id, 'content', e.target.value)}
                                        placeholder="Traducción Markdown..."
                                        className="h-7 text-xs"
                                    />
                                </>
                            ) : block.type === 'group' ? (
                                <>
                                    <p className="text-muted-foreground font-medium">[Grupo] {block.title}</p>
                                    <Input
                                        value={activeTr.blocks?.[block.block_id]?.title ?? ''}
                                        onChange={(e) => updateBlockTranslation(block.block_id, 'title', e.target.value)}
                                        placeholder="Título traducido..."
                                        className="h-7 text-xs"
                                    />
                                </>
                            ) : (
                                <>
                                    <p className="text-muted-foreground font-medium">{block.label}</p>
                                    <Input
                                        value={activeTr.blocks?.[block.block_id]?.label ?? ''}
                                        onChange={(e) => updateBlockTranslation(block.block_id, 'label', e.target.value)}
                                        placeholder="Enunciado traducido..."
                                        className="h-7 text-xs"
                                    />
                                </>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-muted-foreground">Añade un idioma secundario arriba para comenzar a traducir.</p>
            )}
        </div>
    );
}
