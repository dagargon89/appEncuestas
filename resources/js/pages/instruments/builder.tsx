import { EditorContext } from '@/components/editor/editor-context';
import { SLASH_COMMANDS, SlashCommand } from '@/components/editor/extensions/slash-command';
import { UniqueBlockId, generateUuid } from '@/components/editor/extensions/unique-block-id';
import { DimensionsPanel } from '@/components/editor/inspector/dimensions-panel';
import { ExpertPanel } from '@/components/editor/inspector/expert-panel';
import { LogicPanel } from '@/components/editor/inspector/logic-panel';
import { PageBreakNode, QuestionGroupNode } from '@/components/editor/nodes/container-nodes';
import { QuestionMatrixNode } from '@/components/editor/nodes/matrix-node';
import {
    QuestionFileNode,
    QuestionLikertNode,
    QuestionLongTextNode,
    QuestionMultiChoiceNode,
    QuestionNumberNode,
    QuestionShortTextNode,
    QuestionSingleChoiceNode,
} from '@/components/editor/nodes/question-nodes';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { type Dimension, type InstrumentSchema, type LogicRule, type SchemaBlock, type VariableDef } from '@/types/schema';
import { Head, Link } from '@inertiajs/react';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import axios from 'axios';
import { CheckCircle2, Eye, Loader2, PanelRightClose, PanelRightOpen, Plus, Rocket, Save } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface Props {
    workspace: {
        id: string;
        name: string;
        slug: string;
    };
    instrument: {
        id: string;
        title: string;
        slug: string;
        status: string;
        draft_schema: InstrumentSchema;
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
        { title: 'Workspaces', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Constructor', href: `/instruments/${instrument.id}/builder` },
    ];

    const [title, setTitle] = useState(instrument.title);
    const [dimensions, setDimensions] = useState<Dimension[]>(instrument.draft_schema.dimensions ?? []);
    const [logic, setLogic] = useState<LogicRule[]>(instrument.draft_schema.logic ?? []);
    const [canonicalSchema, setCanonicalSchema] = useState<InstrumentSchema>(instrument.draft_schema);
    const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
    const [inspectorOpen, setInspectorOpen] = useState(true);
    const [activeTab, setActiveTab] = useState<'block' | 'dimensions' | 'logic'>('block');
    const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const [publishState, setPublishState] = useState<{ loading: boolean; message: string | null; errors: string[]; publicUrl: string | null }>({
        loading: false,
        message: null,
        errors: [],
        publicUrl: instrument.status === 'published' ? route('public.instruments.render', instrument.slug) : null,
    });

    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const latestMetaRef = useRef({ title, dimensions, logic });
    latestMetaRef.current = { title, dimensions, logic };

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
            QuestionShortTextNode,
            QuestionLongTextNode,
            QuestionNumberNode,
            QuestionSingleChoiceNode,
            QuestionMultiChoiceNode,
            QuestionLikertNode,
            QuestionMatrixNode,
            QuestionFileNode,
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
    }, [title, dimensions, logic, editor, scheduleAutosave]);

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

                    <div className="bg-muted/30 flex flex-wrap items-center gap-1.5 border-b px-4 py-1.5">
                        <span className="text-muted-foreground mr-1 text-xs">Insertar (o escribe /):</span>
                        {SLASH_COMMANDS.filter((c) => c.id !== 'heading').map((cmd) => (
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
                                <EditorContent editor={editor} />
                            </div>
                        </div>

                        {inspectorOpen && (
                            <aside className="bg-background flex w-80 shrink-0 flex-col border-l">
                                <div className="grid grid-cols-3 border-b text-xs font-medium">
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
                                        Dimensiones ({dimensions.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('logic')}
                                        className={`py-2.5 ${activeTab === 'logic' ? 'border-primary text-primary border-b-2' : 'text-muted-foreground'}`}
                                    >
                                        Lógica ({logic.length})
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
                                </div>
                            </aside>
                        )}
                    </div>
                </div>
            </EditorContext.Provider>
        </AppLayout>
    );
}
