import { MarkdownContent } from '@/components/markdown-content';
import { CalloutCard, ExtendedQuestionInput } from '@/components/survey/extended-question-input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { resolveDisplayBlocks } from '@/lib/randomizer';
import { type BreadcrumbItem } from '@/types';
import { type InstrumentSchema, type SchemaBlock } from '@/types/schema';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Shuffle } from 'lucide-react';
import { useMemo, useState } from 'react';

interface Props {
    workspace: {
        id: string;
        name: string;
    };
    instrument: {
        id: string;
        title: string;
        description: string | null;
        draft_schema: InstrumentSchema;
    };
}

function splitPages(blocks: SchemaBlock[]): SchemaBlock[][] {
    const pages: SchemaBlock[][] = [[]];
    for (const block of blocks) {
        if (block.type === 'page_break') {
            pages.push([]);
        } else {
            pages[pages.length - 1].push(block);
        }
    }
    return pages.filter((p) => p.length > 0);
}

function PreviewBlock({ block }: { block: SchemaBlock }) {
    if (block.type === 'content_markdown') {
        return <MarkdownContent content={block.content} />;
    }

    if (block.type === 'content_callout') {
        return <CalloutCard block={block} />;
    }

    if (block.type === 'hidden_field') {
        return (
            <div className="border-border bg-muted/40 text-muted-foreground rounded-lg border border-dashed px-4 py-3 text-xs">
                <strong>Campo oculto:</strong> <code className="font-mono">{block.variable_code}</code> (captura{' '}
                <code className="font-mono">?{block.url_param || block.variable_code}=...</code>) — no visible para el encuestado.
            </div>
        );
    }

    if (block.type === 'group') {
        return (
            <div className="space-y-4 rounded-xl border border-dashed p-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">{block.title}</h3>
                    {block.randomize_children && (
                        <Badge variant="secondary" className="text-xs">
                            <Shuffle className="mr-1 h-3 w-3" />
                            Orden aleatorizado
                        </Badge>
                    )}
                </div>
                <div className="space-y-4">
                    {block.children.map((child) => (
                        <PreviewBlock key={child.block_id} block={child} />
                    ))}
                </div>
            </div>
        );
    }

    if (block.type === 'question_matrix') {
        return (
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-base">{block.label}</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b">
                                <th className="py-2 text-left font-medium">Ítem</th>
                                {block.columns.map((col) => (
                                    <th key={col.id} className="px-2 py-2 text-center font-medium">
                                        {col.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {block.rows.map((row) => (
                                <tr key={row.id} className="border-b last:border-b-0">
                                    <td className="py-2.5 pr-4">
                                        <span>{row.label}</span>
                                        <span className="text-muted-foreground ml-2 font-mono text-[11px]">{row.variable_code}</span>
                                    </td>
                                    {block.columns.map((col) => (
                                        <td key={col.id} className="px-2 py-2.5 text-center">
                                            <input type="radio" name={row.variable_code} value={col.numeric_value} />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </CardContent>
            </Card>
        );
    }

    if (block.type === 'page_break') {
        return null;
    }

    return (
        <Card>
            <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">
                        {block.label}
                        {block.required && <span className="text-destructive ml-1">*</span>}
                    </CardTitle>
                    <Badge variant="outline" className="font-mono text-[11px]">
                        {block.variable_code}
                    </Badge>
                </div>
                {block.help_text && <p className="text-muted-foreground text-xs">{block.help_text}</p>}
            </CardHeader>
            <CardContent>
                {block.type === 'question_short_text' && <Input placeholder="Tu respuesta..." />}
                {block.type === 'question_long_text' && (
                    <textarea className="border-input bg-background w-full rounded-md border p-2 text-sm" rows={3} />
                )}
                {block.type === 'question_number' && <Input type="number" min={block.min ?? undefined} max={block.max ?? undefined} />}
                {block.type === 'question_file' && <Input type="file" />}
                {(block.type === 'question_single_choice' || block.type === 'question_likert') && (
                    <div className="space-y-2">
                        {(block.options ?? []).map((opt) => (
                            <label key={opt.id} className="flex items-center gap-2 text-sm">
                                <input type="radio" name={block.variable_code} value={opt.numeric_value} />
                                <span>{opt.label}</span>
                            </label>
                        ))}
                    </div>
                )}
                {block.type === 'question_multi_choice' && (
                    <div className="space-y-2">
                        {(block.options ?? []).map((opt) => (
                            <label key={opt.id} className="flex items-center gap-2 text-sm">
                                <input type="checkbox" value={opt.numeric_value} />
                                <span>{opt.label}</span>
                            </label>
                        ))}
                    </div>
                )}
                <ExtendedQuestionInput block={block} value={undefined} onChange={() => {}} />
            </CardContent>
        </Card>
    );
}

export default function InstrumentPreview({ workspace, instrument }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Vista previa', href: `/instruments/${instrument.id}/preview` },
    ];

    const [seed, setSeed] = useState('preview-seed-1');
    const [pageIndex, setPageIndex] = useState(0);

    const pages = useMemo(() => {
        const ordered = resolveDisplayBlocks(instrument.draft_schema.blocks ?? [], seed);
        return splitPages(ordered);
    }, [instrument.draft_schema.blocks, seed]);

    const currentPage = pages[pageIndex] ?? [];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Vista previa — ${instrument.title}`} />
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">{instrument.title}</h1>
                        {instrument.description && <p className="text-muted-foreground text-sm">{instrument.description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSeed(`preview-seed-${Math.random().toString(36).slice(2, 8)}`)}
                        >
                            <Shuffle className="mr-1.5 h-3.5 w-3.5" />
                            Re-aleatorizar
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href={route('instruments.builder', instrument.id)}>
                                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                                Volver al constructor
                            </Link>
                        </Button>
                    </div>
                </div>

                {pages.length === 0 ? (
                    <Card>
                        <CardContent className="text-muted-foreground py-12 text-center text-sm">
                            El borrador aún no tiene bloques. Añade preguntas en el constructor.
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        <div className="space-y-4">
                            {currentPage.map((block) => (
                                <PreviewBlock key={block.block_id} block={block} />
                            ))}
                        </div>
                        {pages.length > 1 && (
                            <div className="flex items-center justify-between border-t pt-4">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={pageIndex === 0}
                                    onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                                >
                                    Anterior
                                </Button>
                                <span className="text-muted-foreground text-xs">
                                    Página {pageIndex + 1} de {pages.length}
                                </span>
                                <Button
                                    type="button"
                                    disabled={pageIndex >= pages.length - 1}
                                    onClick={() => setPageIndex((p) => Math.min(pages.length - 1, p + 1))}
                                >
                                    Siguiente
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </AppLayout>
    );
}
