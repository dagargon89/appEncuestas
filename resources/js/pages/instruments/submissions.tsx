import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, Eye, Paperclip } from 'lucide-react';

interface SubmissionRow {
    id: string;
    status: string;
    version_number: number | null;
    wave: string | null;
    completed_at: string | null;
    duration_ms: number;
    quality_flags: string[];
    computed_scores: Record<string, number>;
    files_count: number;
}

interface Props {
    workspace: { id: string; name: string };
    instrument: { id: string; title: string; slug: string };
    filters: { status: string };
    submissions: SubmissionRow[];
    can_audit: boolean;
}

export default function InstrumentSubmissions({ workspace, instrument, filters, submissions, can_audit }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Respuestas', href: `/instruments/${instrument.id}/submissions` },
    ];

    const setStatusFilter = (status: string) => {
        router.get(route('instruments.submissions.index', instrument.id), status ? { status } : {}, {
            preserveState: true,
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Respuestas — ${instrument.title}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Respuestas individuales</h1>
                        <p className="text-muted-foreground text-sm">
                            Inspecciona envíos, compara valores crudos vs codificados y descarga adjuntos firmados.
                        </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                        {[
                            { value: '', label: 'Todos' },
                            { value: 'completed', label: 'Completados' },
                            { value: 'in_progress', label: 'En progreso' },
                        ].map((opt) => (
                            <Button
                                key={opt.value}
                                size="sm"
                                variant={filters.status === opt.value ? 'default' : 'outline'}
                                onClick={() => setStatusFilter(opt.value)}
                            >
                                {opt.label}
                            </Button>
                        ))}
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Envíos ({submissions.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        {submissions.length === 0 ? (
                            <p className="text-muted-foreground py-8 text-center text-sm">Sin envíos para el filtro seleccionado.</p>
                        ) : (
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="border-b text-left">
                                        <th className="py-2 pr-3">ID</th>
                                        <th className="py-2 pr-3">Estado</th>
                                        <th className="py-2 pr-3">Ver.</th>
                                        <th className="py-2 pr-3">Ola</th>
                                        <th className="py-2 pr-3">Duración</th>
                                        <th className="py-2 pr-3">Adjuntos</th>
                                        {can_audit && <th className="py-2 pr-3">Calidad</th>}
                                        <th className="py-2 text-right">Detalle</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {submissions.map((s) => (
                                        <tr key={s.id} className="border-b last:border-b-0">
                                            <td className="py-2.5 pr-3 font-mono">{s.id.slice(0, 8)}…</td>
                                            <td className="py-2.5 pr-3">
                                                <Badge variant={s.status === 'completed' ? 'default' : 'secondary'}>{s.status}</Badge>
                                            </td>
                                            <td className="py-2.5 pr-3">v{s.version_number ?? 1}</td>
                                            <td className="py-2.5 pr-3">{s.wave ?? '—'}</td>
                                            <td className="py-2.5 pr-3 font-mono">{Math.round(s.duration_ms / 1000)} s</td>
                                            <td className="py-2.5 pr-3">
                                                {s.files_count > 0 ? (
                                                    <span className="inline-flex items-center gap-1">
                                                        <Paperclip className="h-3.5 w-3.5" />
                                                        {s.files_count}
                                                    </span>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                            {can_audit && (
                                                <td className="py-2.5 pr-3">
                                                    {s.quality_flags.length === 0 ? (
                                                        <Badge variant="outline">OK</Badge>
                                                    ) : (
                                                        <div className="flex flex-wrap gap-1">
                                                            {s.quality_flags.map((f) => (
                                                                <Badge key={f} variant="destructive" className="text-[11px]">
                                                                    <AlertTriangle className="mr-1 h-3 w-3" />
                                                                    {f}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>
                                            )}
                                            <td className="py-2.5 text-right">
                                                <Button size="sm" variant="ghost" asChild>
                                                    <Link href={route('instruments.submissions.show', [instrument.id, s.id])}>
                                                        <Eye className="mr-1 h-3.5 w-3.5" />
                                                        Ver
                                                    </Link>
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
