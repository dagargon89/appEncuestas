import { EditorContext } from '@/components/editor/editor-context';
import { SLASH_COMMANDS, SlashCommand } from '@/components/editor/extensions/slash-command';
import { UniqueBlockId, generateUuid } from '@/components/editor/extensions/unique-block-id';
import { DimensionsPanel } from '@/components/editor/inspector/dimensions-panel';
import { ExpertPanel } from '@/components/editor/inspector/expert-panel';
import { LogicPanel } from '@/components/editor/inspector/logic-panel';
import { ThemePanel, type ThemeConfig } from '@/components/editor/inspector/theme-panel';
import { TranslationsPanel } from '@/components/editor/inspector/translations-panel';
import { markdownToEditorDoc, schemaToMarkdown } from '@/lib/markdown/schema-markdown';
import { PageBreakNode, QuestionGroupNode } from '@/components/editor/nodes/container-nodes';
import { QuestionMatrixNode } from '@/components/editor/nodes/matrix-node';
import { ALL_QUESTION_NODES } from '@/components/editor/nodes/question-nodes';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type Dimension, type InstrumentSchema, type LocaleTranslation, type LogicRule, type SchemaBlock, type VariableDef } from '@/types/schema';
import { Head, Link } from '@inertiajs/react';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import axios from 'axios';
import { CheckCircle2, Code2, Eye, GitBranch, Loader2, PanelRightClose, PanelRightOpen, PenLine, Plus, Rocket, Save } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';

const LogicFlowView = lazy(() => import('@/components/editor/logic-flow-view'));

interface Props {
    workspace: {
        id: string;
        name: string;
        slug: string;
        default_theme?: ThemeConfig;
    };
    instrument: {
        id: string;
        title: string;
        slug: string;
        status: string;
        draft_schema: InstrumentSchema;
        theme_config?: ThemeConfig;
    };
}

function flattenBlockOptions(blocks: SchemaBlock[]): { block_id: string; label: string }[] {
    const out: { block_id: string; label: string }[] = [];
    for (const block of blocks) {
        if (block.type === 'group') {
            out.push({ block_id: block.block_id, label: `[Grupo] ${block.title}` });
            out.push(...flattenBlockOptions(block.children));
        } else if (block.type === 'content_markdown') {
            out.push({ block_id: block.block_id, label: `[Texto] ${block.content.slice(0, 32)}` });
        } else if (block.type === 'content_callout') {
            out.push({ block_id: block.block_id, label: `[Aviso] ${block.title}` });
        } else if (block.type === 'page_break') {
            continue;
        } else {
            out.push({ block_id: block.block_id, label: block.label || block.type });
        }
    }
    return out;
}

export default function InstrumentBuilder({ workspace, instrument }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Constructor', href: `/instruments/${instrument.id}/builder` },
    ];

    const [title, setTitle] = useState(instrument.title);
    const [dimensions, setDimensions] = useState<Dimension[]>(instrument.draft_schema.dimensions ?? []);
    const [logic, setLogic] = useState<LogicRule[]>(instrument.draft_schema.logic ?? []);
    const [themeConfig, setThemeConfig] = useState<ThemeConfig>(instrument.theme_config ?? {});
    const [i18nState, setI18nState] = useState<{
        default_locale: string;
        available_locales: string[];
        translations: Record<string, LocaleTranslation>;
    }>({
        default_locale: instrument.draft_schema.default_locale ?? 'es',
        available_locales: instrument.draft_schema.available_locales ?? ['es'],
        translations: instrument.draft_schema.translations ?? {},
    });
    const [canonicalSchema, setCanonicalSchema] = useState<InstrumentSchema>(instrument.draft_schema);
    const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
    const [inspectorOpen, setInspectorOpen] = useState(true);
    const [activeTab, setActiveTab] = useState<'block' | 'dimensions' | 'logic' | 'theme' | 'i18n'>('block');
    const [insertCategory, setInsertCategory] = useState<'basic' | 'scales' | 'advanced' | 'structure'>('basic');
    const [viewMode, setViewMode] = useState<'visual' | 'markdown' | 'graph'>('visual');
    const [markdownSource, setMarkdownSource] = useState('');
    const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const [publishState, setPublishState] = useState<{ loading: boolean; message: string | null; errors: string[]; publicUrl: string | null }>({
        loading: false,
        message: null,
        errors: [],
        publicUrl: instrument.status === 'published' ? route('public.instruments.render', instrument.slug) : null,
    });

    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const latestMetaRef = useRef({ title, dimensions, logic, themeConfig, i18nState });
    latestMetaRef.current = { title, dimensions, logic, themeConfig, i18nState };

    const initialDoc = useMemo(() => {
        const doc = instrument.draft_schema?.editor_doc;
        if (doc && typeof doc === 'object' && Array.isArray((doc as { content?: unknown[] }).content)) {
            return doc;
        }
        return {
            type: 'doc',
            content: [
                {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Escribe instrucciones o presiona "/" para insertar un bloque...' }],
                },
            ],
        };
    }, [instrument.draft_schema]);

    const persistDraft = useCallback(
        async (editorDoc: Record<string, unknown>) => {
            setSaveState('saving');
            try {
                const { data } = await axios.patch<{ draft_schema: InstrumentSchema }>(
                    route('instruments.draft.save', instrument.id),
                    {
                        title: latestMetaRef.current.title,
                        editor_doc: editorDoc,
                        dimensions: latestMetaRef.current.dimensions,
                        logic: latestMetaRef.current.logic,
                        theme_config: latestMetaRef.current.themeConfig,
                        default_locale: latestMetaRef.current.i18nState.default_locale,
                        available_locales: latestMetaRef.current.i18nState.available_locales,
                        translations: latestMetaRef.current.i18nState.translations,
                    },
                );
                setCanonicalSchema(data.draft_schema);
                setSaveState('saved');
            } catch {
                setSaveState('error');
            }
        },
        [instrument.id],
    );

    const scheduleAutosave = useCallback(
        (editorDoc: Record<string, unknown>) => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
            debounceRef.current = setTimeout(() => {
                void persistDraft(editorDoc);
            }, 1200);
        },
        [persistDraft],
    );

    const editor = useEditor({
        extensions: [
            StarterKit,
            Placeholder.configure({
                placeholder: 'Escribe texto Markdown o presiona "/" para insertar preguntas, matrices o grupos...',
            }),
            UniqueBlockId,
            ...ALL_QUESTION_NODES,
            QuestionMatrixNode,
            PageBreakNode,
            QuestionGroupNode,
            SlashCommand,
        ],
        content: initialDoc,
        editorProps: {
            attributes: {
                class: 'prose prose-sm dark:prose-invert max-w-none min-h-[60vh] focus:outline-none',
            },
        },
        onUpdate: ({ editor: ed }) => {
            scheduleAutosave(ed.getJSON() as Record<string, unknown>);
        },
    });

    useEffect(() => {
        if (!editor) return;
        scheduleAutosave(editor.getJSON() as Record<string, unknown>);
    }, [title, dimensions, logic, themeConfig, i18nState, editor, scheduleAutosave]);

    const switchViewMode = (nextMode: 'visual' | 'markdown' | 'graph') => {
        if (nextMode === 'markdown') {
            setMarkdownSource(schemaToMarkdown(canonicalSchema.blocks ?? []));
        } else if (viewMode === 'markdown' && editor) {
            const parsedDoc = markdownToEditorDoc(markdownSource);
            editor.commands.setContent(parsedDoc);
            void persistDraft(parsedDoc);
        }
        setViewMode(nextMode);
    };

    useEffect(() => {
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, []);

    const insertQuickBlock = (nodeType: string) => {
        if (!editor) return;
        if (nodeType === 'questionGroup') {
            editor
                .chain()
                .focus()
                .insertContent({
                    type: 'questionGroup',
                    attrs: { block_id: generateUuid(), randomize_children: true },
                    content: [{ type: 'questionLikert', attrs: { block_id: generateUuid() } }],
                })
                .run();
            return;
        }
        editor
            .chain()
            .focus()
            .insertContent({ type: nodeType, attrs: { block_id: generateUuid() } })
            .run();
    };

    const publishInstrument = async () => {
        if (!editor) return;
        setPublishState((s) => ({ ...s, loading: true, message: null, errors: [] }));
        try {
            await persistDraft(editor.getJSON() as Record<string, unknown>);
            const { data } = await axios.post<{ version: { version_number: number }; public_url: string }>(
                route('instruments.publish', instrument.id),
            );
            setPublishState({
                loading: false,
                message: `Versión v${data.version.version_number} publicada.`,
                errors: [],
                publicUrl: data.public_url,
            });
        } catch (err: unknown) {
            const respErrors =
                axios.isAxiosError(err) && err.response?.data?.errors
                    ? (Object.values(err.response.data.errors).flat() as string[])
                    : ['No se pudo publicar el instrumento.'];
            setPublishState((s) => ({ ...s, loading: false, errors: respErrors }));
        }
    };

    const blockOptions = useMemo(() => flattenBlockOptions(canonicalSchema.blocks ?? []), [canonicalSchema.blocks]);
    const variables: VariableDef[] = canonicalSchema.variables ?? [];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Constructor — ${title}`} />
            <EditorContext.Provider value={{ selectedBlockId, onSelectBlock: setSelectedBlockId }}>
                <div className="flex h-[calc(100vh-4rem)] flex-col">
                    <div className="bg-background flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                            <Input
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="max-w-md border-none px-1 text-base font-semibold shadow-none focus-visible:ring-0"
                            />
                            <Badge variant="outline" className="text-xs">
                                {instrument.status}
                            </Badge>
                            <span className="text-muted-foreground flex items-center gap-1 text-xs">
                                {saveState === 'saving' && (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        Guardando...
                                    </>
                                )}
                                {saveState === 'saved' && (
                                    <>
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                        Guardado
                                    </>
                                )}
                                {saveState === 'error' && <span className="text-destructive">Error al guardar</span>}
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="bg-muted flex items-center rounded-md p-0.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => switchViewMode('visual')}
                                    className={`flex items-center gap-1 rounded px-2 py-1 ${viewMode === 'visual' ? 'bg-background font-medium shadow-xs' : 'text-muted-foreground'}`}
                                >
                                    <PenLine className="h-3.5 w-3.5" />
                                    Visual
                                </button>
                                <button
                                    type="button"
                                    onClick={() => switchViewMode('markdown')}
                                    className={`flex items-center gap-1 rounded px-2 py-1 ${viewMode === 'markdown' ? 'bg-background font-medium shadow-xs' : 'text-muted-foreground'}`}
                                >
                                    <Code2 className="h-3.5 w-3.5" />
                                    Markdown
                                </button>
                                <button
                                    type="button"
                                    onClick={() => switchViewMode('graph')}
                                    className={`flex items-center gap-1 rounded px-2 py-1 ${viewMode === 'graph' ? 'bg-background font-medium shadow-xs' : 'text-muted-foreground'}`}
                                >
                                    <GitBranch className="h-3.5 w-3.5" />
                                    Grafo
                                </button>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => editor && void persistDraft(editor.getJSON() as Record<string, unknown>)}
                            >
                                <Save className="mr-1.5 h-3.5 w-3.5" />
                                Guardar
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={route('instruments.preview', instrument.id)}>
                                    <Eye className="mr-1.5 h-3.5 w-3.5" />
                                    Vista previa
                                </Link>
                            </Button>
                            <Button type="button" size="sm" disabled={publishState.loading} onClick={() => void publishInstrument()}>
                                <Rocket className="mr-1.5 h-3.5 w-3.5" />
                                {publishState.loading ? 'Publicando...' : 'Publicar'}
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setInspectorOpen((prev) => !prev)}
                            >
                                {inspectorOpen ? (
                                    <PanelRightClose className="h-4 w-4" />
                                ) : (
                                    <PanelRightOpen className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                    </div>

                    <div className="bg-muted/30 space-y-1.5 border-b px-4 py-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-muted-foreground mr-1 text-xs">Insertar (o escribe /):</span>
                            {(
                                [
                                    { id: 'basic', label: 'Básicos' },
                                    { id: 'scales', label: 'Escalas y Psicometría' },
                                    { id: 'advanced', label: 'Avanzados' },
                                    { id: 'structure', label: 'Estructura' },
                                ] as const
                            ).map((cat) => (
                                <Button
                                    key={cat.id}
                                    type="button"
                                    size="sm"
                                    variant={insertCategory === cat.id ? 'default' : 'ghost'}
                                    className="h-6 px-2 text-xs"
                                    onClick={() => setInsertCategory(cat.id)}
                                >
                                    {cat.label}
                                </Button>
                            ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {SLASH_COMMANDS.filter((c) => {
                                const groups: Record<'basic' | 'scales' | 'advanced' | 'structure', string[]> = {
                                    basic: [
                                        'questionShortText',
                                        'questionLongText',
                                        'questionNumber',
                                        'questionSingleChoice',
                                        'questionMultiChoice',
                                        'questionDropdown',
                                        'questionBoolean',
                                        'questionDate',
                                        'questionEmail',
                                        'questionPhone',
                                    ],
                                    scales: ['questionLikert', 'questionMatrix', 'questionNps', 'questionRating', 'questionSlider', 'questionRanking'],
                                    advanced: ['questionConsent', 'questionFile', 'questionUrl', 'questionSignature', 'hiddenField'],
                                    structure: ['contentCallout', 'questionGroup', 'pageBreak'],
                                };
                                return groups[insertCategory].includes(c.id);
                            }).map((cmd) => (
                                <Button
                                    key={cmd.id}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => insertQuickBlock(cmd.id)}
                                >
                                    <Plus className="mr-1 h-3 w-3" />
                                    {cmd.title}
                                </Button>
                            ))}
                        </div>
                    </div>

                    <div className="flex min-h-0 flex-1 overflow-hidden">
                        <div className="flex-1 overflow-y-auto px-4 py-8 md:px-12">
                            <div className="mx-auto max-w-3xl">
                                {publishState.message && (
                                    <div className="mb-4 flex items-center justify-between rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                                        <span>{publishState.message}</span>
                                        {publishState.publicUrl && (
                                            <a href={publishState.publicUrl} target="_blank" rel="noreferrer" className="font-medium underline">
                                                Abrir encuesta pública
                                            </a>
                                        )}
                                    </div>
                                )}
                                {publishState.errors.length > 0 && (
                                    <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">
                                        <p className="font-semibold">Errores antes de publicar:</p>
                                        <ul className="mt-1 list-disc pl-4">
                                            {publishState.errors.map((e, i) => (
                                                <li key={i}>{e}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                {viewMode === 'visual' && <EditorContent editor={editor} />}
                                {viewMode === 'markdown' && (
                                    <div className="space-y-2">
                                        <p className="text-muted-foreground text-xs">
                                            Edición bidireccional de Markdown plano. Al volver a <strong>Visual</strong> los bloques se sincronizan automáticamente.
                                        </p>
                                        <textarea
                                            value={markdownSource}
                                            onChange={(e) => setMarkdownSource(e.target.value)}
                                            rows={24}
                                            className="border-input bg-background w-full rounded-lg border p-4 font-mono text-xs leading-relaxed"
                                        />
                                    </div>
                                )}
                                {viewMode === 'graph' && (
                                    <div className="bg-background border-border h-[68vh] w-full overflow-hidden rounded-xl border">
                                        <Suspense fallback={<div className="text-muted-foreground p-6 text-xs">Cargando grafo lógico...</div>}>
                                            <LogicFlowView blocks={canonicalSchema.blocks ?? []} logic={logic} />
                                        </Suspense>
                                    </div>
                                )}
                            </div>
                        </div>

                        {inspectorOpen && (
                            <aside className="bg-background flex w-80 shrink-0 flex-col border-l">
                                <div className="grid grid-cols-5 border-b text-[11px] font-medium">
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('block')}
                                        className={`py-2.5 ${activeTab === 'block' ? 'border-primary text-primary border-b-2' : 'text-muted-foreground'}`}
                                    >
                                        Bloque
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('dimensions')}
                                        className={`py-2.5 ${activeTab === 'dimensions' ? 'border-primary text-primary border-b-2' : 'text-muted-foreground'}`}
                                    >
                                        Dim.
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('logic')}
                                        className={`py-2.5 ${activeTab === 'logic' ? 'border-primary text-primary border-b-2' : 'text-muted-foreground'}`}
                                    >
                                        Lógica
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('theme')}
                                        className={`py-2.5 ${activeTab === 'theme' ? 'border-primary text-primary border-b-2' : 'text-muted-foreground'}`}
                                    >
                                        Tema
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('i18n')}
                                        className={`py-2.5 ${activeTab === 'i18n' ? 'border-primary text-primary border-b-2' : 'text-muted-foreground'}`}
                                    >
                                        i18n
                                    </button>
                                </div>

                                <div className="flex-1 overflow-y-auto">
                                    {activeTab === 'block' && (
                                        <ExpertPanel
                                            editor={editor}
                                            selectedBlockId={selectedBlockId}
                                            dimensions={dimensions}
                                        />
                                    )}
                                    {activeTab === 'dimensions' && (
                                        <DimensionsPanel dimensions={dimensions} onChange={setDimensions} />
                                    )}
                                    {activeTab === 'logic' && (
                                        <LogicPanel
                                            logic={logic}
                                            variables={variables}
                                            blocks={blockOptions}
                                            onChange={setLogic}
                                        />
                                    )}
                                    {activeTab === 'theme' && (
                                        <ThemePanel
                                            theme={themeConfig}
                                            workspaceDefaultTheme={workspace.default_theme ?? {}}
                                            onChange={setThemeConfig}
                                        />
                                    )}
                                    {activeTab === 'i18n' && (
                                        <TranslationsPanel
                                            defaultLocale={i18nState.default_locale}
                                            availableLocales={i18nState.available_locales}
                                            translations={i18nState.translations}
                                            blocks={canonicalSchema.blocks ?? []}
                                            onChange={setI18nState}
                                        />
                                    )}
                                </div>
                            </aside>
                        )}
                    </div>
                </div>
            </EditorContext.Provider>
        </AppLayout>
    );
}
