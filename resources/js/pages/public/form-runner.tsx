import { MarkdownContent } from '@/components/markdown-content';
import { CalloutCard, ExtendedQuestionInput } from '@/components/survey/extended-question-input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { localizeSchema } from '@/lib/engine/i18n';
import { resolvePiping } from '@/lib/engine/piping';
import { evaluateInstrument } from '@/lib/engine/scoring';
import { resolveDisplayBlocks } from '@/lib/randomizer';
import { type InstrumentSchema, type SchemaBlock } from '@/types/schema';
import { Head } from '@inertiajs/react';
import axios from 'axios';
import { CheckCircle2, Loader2, Paperclip } from 'lucide-react';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface PublicInstrumentPayload {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    version_id: string;
    version_number: number;
    schema_snapshot: InstrumentSchema;
    theme_config: Record<string, string>;
    settings: {
        allow_partial_save: boolean;
        clear_value_on_hide: boolean;
        require_token: boolean;
    };
}

interface Props {
    error: string | null;
    instrument: PublicInstrumentPayload | null;
    prefill: Record<string, unknown>;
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

function getUrlParams(): Record<string, string> {
    if (typeof window === 'undefined') return {};
    const params = new URLSearchParams(window.location.search);
    const out: Record<string, string> = {};
    params.forEach((value, key) => {
        out[key] = value;
    });
    return out;
}

export default function FormRunner({ error, instrument, prefill }: Props) {
    const [answersRaw, setAnswersRaw] = useState<Record<string, unknown>>(prefill ?? {});
    const [sessionToken, setSessionToken] = useState<string | null>(null);
    const [sessionError, setSessionError] = useState<string | null>(null);
    const [pageIndex, setPageIndex] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [uploadedNames, setUploadedNames] = useState<Record<string, string>>({});
    const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

    const urlParams = useMemo(() => getUrlParams(), []);
    const availableLocales = useMemo(
        () => instrument?.schema_snapshot.available_locales ?? [instrument?.schema_snapshot.default_locale ?? 'es'],
        [instrument],
    );
    const [activeLocale, setActiveLocale] = useState<string>(() => {
        const defaultLoc = instrument?.schema_snapshot.default_locale ?? 'es';
        const fromUrl = urlParams.lang;
        if (fromUrl && availableLocales.includes(fromUrl)) return fromUrl;
        return defaultLoc;
    });
    const localizedSchema = useMemo(
        () => (instrument ? localizeSchema(instrument.schema_snapshot, activeLocale) : null),
        [instrument, activeLocale],
    );
    const lastInteractionRef = useRef<number>(Date.now());
    const pendingLatenciesRef = useRef<Record<string, number>>({});
    const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const activeBlockIdRef = useRef<string | null>(null);
    const hasStartedRef = useRef<boolean>(false);
    const submittedRef = useRef<boolean>(false);

    useEffect(() => {
        if (!instrument) return;
        const hiddenDefaults: Record<string, unknown> = {};
        const walk = (blocks: SchemaBlock[]) => {
            for (const b of blocks) {
                if (b.type === 'group') {
                    walk(b.children);
                } else if (b.type === 'hidden_field') {
                    const paramKey = b.url_param || b.variable_code;
                    const resolved = urlParams[paramKey] ?? b.default_value ?? '';
                    if (resolved !== '') {
                        hiddenDefaults[b.variable_code] = resolved;
                    }
                }
            }
        };
        walk(instrument.schema_snapshot.blocks ?? []);
        if (Object.keys(hiddenDefaults).length > 0) {
            setAnswersRaw((prev) => ({ ...hiddenDefaults, ...prev }));
        }
    }, [instrument, urlParams]);

    const recordEvent = useCallback(
        (slug: string, token: string, eventType: string, blockId: string | null = null) => {
            void axios
                .post(`/api/public/instruments/${slug}/events`, {
                    session_token: token,
                    event_type: eventType,
                    block_id: blockId,
                })
                .catch(() => {});
        },
        [],
    );

    useEffect(() => {
        if (!instrument || error) return;
        let active = true;
        const storageKey = `survey_session:${instrument.slug}`;

        const initSession = async () => {
            const existingToken = instrument.settings.allow_partial_save ? localStorage.getItem(storageKey) : null;

            if (existingToken) {
                try {
                    const { data } = await axios.get<{
                        session_token: string;
                        status: string;
                        answers_raw: Record<string, unknown>;
                    }>(`/api/public/submissions/${existingToken}`);

                    if (active && data.status === 'in_progress') {
                        setSessionToken(data.session_token);
                        setAnswersRaw({ ...prefill, ...(data.answers_raw ?? {}) });
                        return;
                    }
                } catch {
                    localStorage.removeItem(storageKey);
                }
            }

            try {
                const { data } = await axios.post<{
                    session_token: string;
                    answers_raw: Record<string, unknown>;
                }>('/api/public/submissions', {
                    slug: instrument.slug,
                    token: urlParams.t ?? urlParams.token ?? null,
                });

                    if (active) {
                        setSessionToken(data.session_token);
                        recordEvent(instrument.slug, data.session_token, 'view');
                        if (instrument.settings.allow_partial_save) {
                            localStorage.setItem(storageKey, data.session_token);
                        }
                        if (data.answers_raw && Object.keys(data.answers_raw).length > 0) {
                            setAnswersRaw((prev) => ({ ...prev, ...data.answers_raw }));
                        }
                    }
            } catch (err: unknown) {
                if (!active) return;
                const msg =
                    axios.isAxiosError(err) && typeof err.response?.data?.message === 'string'
                        ? err.response.data.message
                        : 'No se pudo iniciar la sesión de respuesta.';
                setSessionError(msg);
            }
        };

        void initSession();

        return () => {
            active = false;
            if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        };
    }, [instrument, error, prefill, urlParams.t, urlParams.token, recordEvent]);

    useEffect(() => {
        if (!instrument || !sessionToken) return;
        const onPageHide = () => {
            if (submittedRef.current) return;
            const payload = JSON.stringify({
                session_token: sessionToken,
                event_type: 'block_dropoff',
                block_id: activeBlockIdRef.current,
            });
            if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
                navigator.sendBeacon(
                    `/api/public/instruments/${instrument.slug}/events`,
                    new Blob([payload], { type: 'application/json' }),
                );
            }
        };
        window.addEventListener('pagehide', onPageHide);
        return () => window.removeEventListener('pagehide', onPageHide);
    }, [instrument, sessionToken]);

    const flushPartialSave = useCallback(
        async (token: string, nextAnswers: Record<string, unknown>) => {
            const deltas = { ...pendingLatenciesRef.current };
            pendingLatenciesRef.current = {};
            try {
                await axios.patch(`/api/public/submissions/${token}`, {
                    answers_raw: nextAnswers,
                    telemetry: { block_latencies_ms: deltas },
                });
            } catch {
                // Reintenta en la próxima interacción o al finalizar
            }
        },
        [],
    );

    const sessionSeed = useMemo(
        () => sessionToken ?? `${instrument?.slug ?? 'anon'}-${instrument?.version_number ?? 1}`,
        [sessionToken, instrument],
    );

    const evaluation = useMemo(() => {
        if (!instrument) {
            return { visibleBlockIds: [], effectiveAnswersRaw: {}, answersCoded: {}, computedScores: {} };
        }
        return evaluateInstrument(
            instrument.schema_snapshot,
            answersRaw,
            instrument.settings.clear_value_on_hide,
        );
    }, [instrument, answersRaw]);

    const visibleSet = useMemo(() => new Set(evaluation.visibleBlockIds), [evaluation.visibleBlockIds]);

    const pages = useMemo(() => {
        if (!localizedSchema) return [];
        const ordered = resolveDisplayBlocks(localizedSchema.blocks ?? [], sessionSeed);
        return splitPages(ordered);
    }, [localizedSchema, sessionSeed]);

    if (error || sessionError || !instrument) {
        return (
            <div className="survey-light bg-muted/30 flex min-h-screen items-center justify-center p-4">
                <Head title="Encuesta no disponible" />
                <Card className="w-full max-w-md">
                    <CardHeader>
                        <CardTitle>Instrumento no disponible</CardTitle>
                        <CardDescription>{error ?? sessionError ?? 'Esta encuesta no se encuentra publicada.'}</CardDescription>
                    </CardHeader>
                </Card>
            </div>
        );
    }

    const fontStack =
        instrument.theme_config?.font_family === 'serif'
            ? 'Georgia, Cambria, "Times New Roman", serif'
            : instrument.theme_config?.font_family === 'mono'
              ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
              : 'inherit';

    const themeStyle = {
        '--survey-accent': instrument.theme_config?.accent_color || '#18181b',
        '--survey-bg': instrument.theme_config?.background_color || '#fafafa',
        '--survey-surface': instrument.theme_config?.surface_color || '#ffffff',
        '--survey-radius': instrument.theme_config?.border_radius || '0.75rem',
        fontFamily: fontStack,
    } as CSSProperties;

    const setAnswer = (blockId: string, varCode: string, value: unknown) => {
        const now = Date.now();
        const delta = Math.max(0, now - lastInteractionRef.current);
        lastInteractionRef.current = now;
        pendingLatenciesRef.current[blockId] = (pendingLatenciesRef.current[blockId] ?? 0) + delta;
        activeBlockIdRef.current = blockId;

        if (!hasStartedRef.current && sessionToken) {
            hasStartedRef.current = true;
            recordEvent(instrument.slug, sessionToken, 'start', blockId);
        }

        setAnswersRaw((prev) => {
            const next = { ...prev, [varCode]: value };
            const reevaluated = evaluateInstrument(
                instrument.schema_snapshot,
                next,
                instrument.settings.clear_value_on_hide,
            );

            if (sessionToken && instrument.settings.allow_partial_save) {
                if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
                saveTimerRef.current = setTimeout(() => {
                    void flushPartialSave(sessionToken, reevaluated.effectiveAnswersRaw);
                }, 600);
            }

            return reevaluated.effectiveAnswersRaw;
        });
    };

    const handleFileUpload = async (blockId: string, varCode: string, file: File) => {
        if (!sessionToken) return;
        setUploadErrors((prev) => ({ ...prev, [blockId]: '' }));

        const formData = new FormData();
        formData.append('block_id', blockId);
        formData.append('file', file);

        try {
            const { data } = await axios.post<{ file_id: string; original_name: string }>(
                `/api/public/submissions/${sessionToken}/files`,
                formData,
            );
            setUploadedNames((prev) => ({ ...prev, [blockId]: data.original_name }));
            setAnswer(blockId, varCode, data.file_id);
        } catch (err: unknown) {
            const msg =
                axios.isAxiosError(err) && err.response?.data?.errors?.file?.[0]
                    ? String(err.response.data.errors.file[0])
                    : 'Error al subir el archivo.';
            setUploadErrors((prev) => ({ ...prev, [blockId]: msg }));
        }
    };

    const validatePageBlocks = (blocksToCheck: SchemaBlock[]): boolean => {
        const nextErrors: Record<string, string> = {};

        const inspect = (list: SchemaBlock[]) => {
            for (const block of list) {
                if (!visibleSet.has(block.block_id)) continue;
                if (block.type === 'group') {
                    inspect(block.children);
                    continue;
                }
                if (
                    block.type === 'content_markdown' ||
                    block.type === 'content_callout' ||
                    block.type === 'page_break' ||
                    block.type === 'hidden_field' ||
                    block.type === 'question_matrix'
                ) {
                    continue;
                }

                const val = evaluation.effectiveAnswersRaw[block.variable_code];
                const isEmpty =
                    val === undefined ||
                    val === null ||
                    val === '' ||
                    (Array.isArray(val) && val.length === 0);

                if (block.type === 'question_consent' && block.required && val !== true) {
                    nextErrors[block.block_id] = 'Debes aceptar para continuar.';
                    continue;
                }

                if (block.required && isEmpty && block.type !== 'question_boolean') {
                    nextErrors[block.block_id] = 'Esta pregunta es obligatoria.';
                    continue;
                }

                if (block.type === 'question_boolean' && block.required && typeof val !== 'boolean') {
                    nextErrors[block.block_id] = 'Selecciona una opción para continuar.';
                    continue;
                }

                if (!isEmpty && block.type === 'question_email') {
                    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                    if (!emailRegex.test(String(val))) {
                        nextErrors[block.block_id] = 'Ingresa un correo electrónico válido.';
                    }
                }

                if (!isEmpty && block.type === 'question_url') {
                    if (!/^https?:\/\/.+/i.test(String(val))) {
                        nextErrors[block.block_id] = 'Ingresa una URL válida que inicie con http:// o https://.';
                    }
                }
            }
        };

        inspect(blocksToCheck);
        setValidationErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleComplete = async () => {
        if (!sessionToken) return;
        if (!validatePageBlocks(currentPage)) return;
        setSubmitting(true);
        try {
            const deltas = { ...pendingLatenciesRef.current };
            pendingLatenciesRef.current = {};
            await axios.post(`/api/public/submissions/${sessionToken}/complete`, {
                answers_raw: evaluation.effectiveAnswersRaw,
                telemetry: { block_latencies_ms: deltas },
            });
            localStorage.removeItem(`survey_session:${instrument.slug}`);
            submittedRef.current = true;
            recordEvent(instrument.slug, sessionToken, 'complete');
            setSubmitted(true);
        } finally {
            setSubmitting(false);
        }
    };

    const currentPage = pages[pageIndex] ?? [];
    const totalVariables = instrument.schema_snapshot.variables?.length ?? 0;
    const answeredVariables = Object.keys(evaluation.effectiveAnswersRaw).length;
    const progress =
        pages.length > 1
            ? Math.round(((pageIndex + 1) / pages.length) * 100)
            : totalVariables > 0
              ? Math.min(100, Math.round((answeredVariables / totalVariables) * 100))
              : 0;

    const renderBlock = (block: SchemaBlock) => {
        if (!visibleSet.has(block.block_id)) return null;

        if (block.type === 'content_markdown') {
            const text = resolvePiping(block.content, evaluation.effectiveAnswersRaw, urlParams);
            return <MarkdownContent key={block.block_id} content={text} />;
        }

        if (block.type === 'content_callout') {
            return (
                <CalloutCard
                    key={block.block_id}
                    block={{
                        ...block,
                        title: resolvePiping(block.title, evaluation.effectiveAnswersRaw, urlParams),
                        content: resolvePiping(block.content, evaluation.effectiveAnswersRaw, urlParams),
                    }}
                />
            );
        }

        if (block.type === 'hidden_field') {
            return null;
        }

        if (block.type === 'group') {
            const visibleChildren = block.children.filter((c) => visibleSet.has(c.block_id));
            if (visibleChildren.length === 0) return null;
            return (
                <div key={block.block_id} className="space-y-4">
                    {block.title && <h2 className="text-base font-semibold">{block.title}</h2>}
                    {visibleChildren.map((child) => renderBlock(child))}
                </div>
            );
        }

        if (block.type === 'page_break') return null;

        if (block.type === 'question_matrix') {
            const title = resolvePiping(block.label, evaluation.effectiveAnswersRaw, urlParams);
            return (
                <Card key={block.block_id} style={{ borderRadius: 'var(--survey-radius)', backgroundColor: 'var(--survey-surface)' }}>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base">
                            {title}
                            {block.required && <span className="text-destructive ml-1">*</span>}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b">
                                    <th className="py-2 text-left font-medium" />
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
                                        <td className="py-2.5 pr-4">{resolvePiping(row.label, evaluation.effectiveAnswersRaw, urlParams)}</td>
                                        {block.columns.map((col) => (
                                            <td key={col.id} className="px-2 py-2.5 text-center">
                                                <input
                                                    type="radio"
                                                    name={row.variable_code}
                                                    checked={String(evaluation.effectiveAnswersRaw[row.variable_code] ?? '') === String(col.numeric_value)}
                                                    onChange={() => setAnswer(block.block_id, row.variable_code, col.numeric_value)}
                                                />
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

        const label = resolvePiping(block.label, evaluation.effectiveAnswersRaw, urlParams);
        const helpText = resolvePiping(block.help_text, evaluation.effectiveAnswersRaw, urlParams);
        const currentVal = evaluation.effectiveAnswersRaw[block.variable_code];

        return (
            <Card key={block.block_id} style={{ borderRadius: 'var(--survey-radius)', backgroundColor: 'var(--survey-surface)' }}>
                <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                        {label}
                        {block.required && <span className="text-destructive ml-1">*</span>}
                    </CardTitle>
                    {helpText && <CardDescription>{helpText}</CardDescription>}
                </CardHeader>
                <CardContent>
                    {block.type === 'question_short_text' && (
                        <Input
                            value={String(currentVal ?? '')}
                            onChange={(e) => setAnswer(block.block_id, block.variable_code, e.target.value)}
                            placeholder="Tu respuesta..."
                        />
                    )}
                    {block.type === 'question_long_text' && (
                        <textarea
                            className="border-input bg-background w-full rounded-md border p-2 text-sm"
                            rows={3}
                            value={String(currentVal ?? '')}
                            onChange={(e) => setAnswer(block.block_id, block.variable_code, e.target.value)}
                        />
                    )}
                    {block.type === 'question_number' && (
                        <Input
                            type="number"
                            min={block.min ?? undefined}
                            max={block.max ?? undefined}
                            value={currentVal === undefined || currentVal === null ? '' : String(currentVal)}
                            onChange={(e) =>
                                setAnswer(block.block_id, block.variable_code, e.target.value === '' ? null : Number(e.target.value))
                            }
                        />
                    )}
                    {(block.type === 'question_single_choice' || block.type === 'question_likert') && (
                        <div className="space-y-2">
                            {(block.options ?? []).map((opt) => (
                                <label key={opt.id} className="flex cursor-pointer items-center gap-2 text-sm">
                                    <input
                                        type="radio"
                                        name={block.variable_code}
                                        checked={String(currentVal ?? '') === String(opt.numeric_value)}
                                        onChange={() => setAnswer(block.block_id, block.variable_code, opt.numeric_value)}
                                    />
                                    <span>{opt.label}</span>
                                </label>
                            ))}
                        </div>
                    )}
                    {block.type === 'question_multi_choice' && (
                        <div className="space-y-2">
                            {(block.options ?? []).map((opt) => {
                                const selectedList = Array.isArray(currentVal) ? currentVal.map(String) : [];
                                const valStr = String(opt.numeric_value);
                                const checked = selectedList.includes(valStr);
                                return (
                                    <label key={opt.id} className="flex cursor-pointer items-center gap-2 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => {
                                                const next = checked
                                                    ? selectedList.filter((v) => v !== valStr)
                                                    : [...selectedList, valStr];
                                                setAnswer(block.block_id, block.variable_code, next);
                                            }}
                                        />
                                        <span>{opt.label}</span>
                                    </label>
                                );
                            })}
                        </div>
                    )}
                    {block.type === 'question_file' && (
                        <div className="space-y-2">
                            <Input
                                type="file"
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) void handleFileUpload(block.block_id, block.variable_code, file);
                                }}
                            />
                            {uploadedNames[block.block_id] && (
                                <p className="flex items-center gap-1.5 text-xs text-emerald-700">
                                    <Paperclip className="h-3.5 w-3.5" />
                                    Archivo subido: {uploadedNames[block.block_id]}
                                </p>
                            )}
                            {uploadErrors[block.block_id] && (
                                <p className="text-destructive text-xs">{uploadErrors[block.block_id]}</p>
                            )}
                        </div>
                    )}
                    <ExtendedQuestionInput
                        block={block}
                        value={currentVal}
                        onChange={(nextVal) => {
                            setValidationErrors((prev) => ({ ...prev, [block.block_id]: '' }));
                            setAnswer(block.block_id, block.variable_code, nextVal);
                        }}
                    />
                    {validationErrors[block.block_id] && (
                        <p className="text-destructive mt-2 text-xs">{validationErrors[block.block_id]}</p>
                    )}
                </CardContent>
            </Card>
        );
    };

    return (
        <div className="survey-light min-h-screen px-4 py-10" style={{ ...themeStyle, backgroundColor: 'var(--survey-bg)' }}>
            <Head title={instrument.title} />
            <div className="mx-auto max-w-2xl space-y-6">
                <div className="space-y-2">
                    <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                        <div
                            className="h-full transition-all"
                            style={{ width: `${progress}%`, backgroundColor: 'var(--survey-accent)' }}
                        />
                    </div>
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">{instrument.title}</h1>
                            {instrument.description && <p className="text-muted-foreground text-sm">{instrument.description}</p>}
                        </div>
                        {availableLocales.length > 1 && (
                            <select
                                aria-label="Idioma"
                                value={activeLocale}
                                onChange={(e) => setActiveLocale(e.target.value)}
                                className="border-input bg-background h-8 rounded-md border px-2 text-xs uppercase"
                            >
                                {availableLocales.map((loc) => (
                                    <option key={loc} value={loc}>
                                        {loc.toUpperCase()}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>
                </div>

                {submitted ? (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
                            <h2 className="text-lg font-semibold">¡Gracias por responder!</h2>
                            <p className="text-muted-foreground text-sm">Tus respuestas han sido registradas.</p>
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        <div className="space-y-4">{currentPage.map((block) => renderBlock(block))}</div>

                        <div className="flex items-center justify-between pt-2">
                            {pageIndex > 0 ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                                >
                                    Anterior
                                </Button>
                            ) : (
                                <div />
                            )}

                            {pageIndex < pages.length - 1 ? (
                                <Button
                                    type="button"
                                    style={{ backgroundColor: 'var(--survey-accent)', borderRadius: 'var(--survey-radius)' }}
                                    onClick={() => {
                                        if (validatePageBlocks(currentPage)) {
                                            setPageIndex((p) => p + 1);
                                        }
                                    }}
                                >
                                    Siguiente
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    disabled={submitting || !sessionToken}
                                    style={{ backgroundColor: 'var(--survey-accent)', borderRadius: 'var(--survey-radius)' }}
                                    onClick={() => void handleComplete()}
                                >
                                    {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Finalizar
                                </Button>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
