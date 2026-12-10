import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';
import axios from 'axios';
import { AlertTriangle, BarChart3, Download, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface DropoffItem {
    block_id: string;
    count: number;
}

interface RecentSubmission {
    id: string;
    version_number: number | null;
    completed_at: string | null;
    duration_ms: number;
    quality_flags: string[];
    computed_scores: Record<string, number>;
}

interface Props {
    workspace: { id: string; name: string };
    instrument: { id: string; title: string; slug: string };
    summary: {
        completed: number;
        in_progress: number;
        funnel: {
            view: number;
            start: number;
            page_view: number;
            block_dropoff: number;
            complete: number;
        };
        dropoffs: DropoffItem[];
    };
    recent_submissions: RecentSubmission[];
    can_audit: boolean;
}

export default function InstrumentAnalytics({ workspace, instrument, summary, recent_submissions, can_audit }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Analítica', href: `/instruments/${instrument.id}/analytics` },
    ];

    const [clusterVar, setClusterVar] = useState('');
    const [clusters, setClusters] = useState<{ cluster_id: number; label: string; count: number; samples: string[] }[]>([]);
    const [clustering, setClustering] = useState(false);

    const runClustering = async () => {
        if (!clusterVar.trim()) return;
        setClustering(true);
        try {
            const { data } = await axios.post<{
                clusters: { cluster_id: number; label: string; count: number; samples: string[] }[];
            }>(route('instruments.analytics.cluster', instrument.id), {
                variable_code: clusterVar.trim().toUpperCase(),
                k: 3,
            });
            setClusters(data.clusters);
        } finally {
            setClustering(false);
        }
    };

    const funnelSteps = [
        { label: 'Vistas (view)', value: summary.funnel.view },
        { label: 'Iniciadas (start)', value: summary.funnel.start },
        { label: 'Completadas (complete)', value: summary.funnel.complete },
    ];
    const maxFunnel = Math.max(1, ...funnelSteps.map((s) => s.value));
    const conversionRate =
        summary.funnel.view > 0 ? Math.round((summary.funnel.complete / summary.funnel.view) * 100) : 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Analítica — ${instrument.title}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Analítica y Embudo</h1>
                        <p className="text-muted-foreground text-sm">
                            Métricas de abandono, auditoría de calidad y exportación estadística dual.
                        </p>
                    </div>
                    <Button asChild>
                        <a href={route('instruments.export', instrument.id)}>
                            <Download className="mr-2 h-4 w-4" />
                            Exportar ZIP Dual
                        </a>
                    </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Respuestas completadas</CardDescription>
                            <CardTitle className="text-3xl">{summary.completed}</CardTitle>
                        </CardHeader>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>En progreso</CardDescription>
                            <CardTitle className="text-3xl">{summary.in_progress}</CardTitle>
                        </CardHeader>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Tasa de finalización</CardDescription>
                            <CardTitle className="text-3xl">{conversionRate}%</CardTitle>
                        </CardHeader>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Eventos de abandono</CardDescription>
                            <CardTitle className="text-3xl">{summary.funnel.block_dropoff}</CardTitle>
                        </CardHeader>
                    </Card>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <BarChart3 className="h-4 w-4" />
                                Embudo de conversión
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {funnelSteps.map((step) => (
                                <div key={step.label} className="space-y-1">
                                    <div className="flex justify-between text-xs">
                                        <span>{step.label}</span>
                                        <span className="font-mono font-semibold">{step.value}</span>
                                    </div>
                                    <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full">
                                        <div
                                            className="bg-primary h-full rounded-full transition-all"
                                            style={{ width: `${Math.round((step.value / maxFunnel) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Abandono por bloque (block_dropoff)</CardTitle>
                            <CardDescription>Último bloque activo al salir sin finalizar.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {summary.dropoffs.length === 0 ? (
                                <p className="text-muted-foreground text-sm">Sin abandonos registrados.</p>
                            ) : (
                                <div className="space-y-2 text-xs">
                                    {summary.dropoffs.map((d) => (
                                        <div key={d.block_id} className="flex items-center justify-between border-b pb-1.5 last:border-b-0">
                                            <span className="font-mono">{d.block_id}</span>
                                            <Badge variant="secondary">{d.count} abandonos</Badge>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Envíos recientes y auditoría de calidad</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        {recent_submissions.length === 0 ? (
                            <p className="text-muted-foreground text-sm">Aún no hay envíos completados.</p>
                        ) : (
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="border-b text-left">
                                        <th className="py-2 pr-3">ID</th>
                                        <th className="py-2 pr-3">Versión</th>
                                        <th className="py-2 pr-3">Duración</th>
                                        <th className="py-2 pr-3">Puntajes</th>
                                        {can_audit && <th className="py-2">Banderas de calidad</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {recent_submissions.map((s) => (
                                        <tr key={s.id} className="border-b last:border-b-0">
                                            <td className="py-2 pr-3 font-mono">{s.id.slice(0, 8)}…</td>
                                            <td className="py-2 pr-3">v{s.version_number ?? 1}</td>
                                            <td className="py-2 pr-3 font-mono">{Math.round(s.duration_ms / 1000)} s</td>
                                            <td className="py-2 pr-3 font-mono">
                                                {Object.entries(s.computed_scores)
                                                    .map(([k, v]) => `${k}=${v}`)
                                                    .join(', ') || '—'}
                                            </td>
                                            {can_audit && (
                                                <td className="py-2">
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
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Sparkles className="h-4 w-4" />
                            Clustering Semántico de Respuestas Abiertas (IA + pgvector)
                        </CardTitle>
                        <CardDescription>
                            Agrupa respuestas abiertas por similitud coseno sobre embeddings vectoriales de 768 dimensiones.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <Input
                                value={clusterVar}
                                onChange={(e) => setClusterVar(e.target.value.toUpperCase())}
                                placeholder="Código de variable abierta (ej. COMENTARIO_ABIERTA)"
                                className="max-w-xs font-mono text-xs"
                            />
                            <Button type="button" size="sm" disabled={clustering || !clusterVar.trim()} onClick={() => void runClustering()}>
                                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                                {clustering ? 'Agrupando...' : 'Agrupar con IA'}
                            </Button>
                        </div>

                        {clusters.length > 0 && (
                            <div className="grid gap-3 md:grid-cols-3">
                                {clusters.map((c) => (
                                    <div key={c.cluster_id} className="space-y-2 rounded-lg border p-3 text-xs">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold">{c.label}</span>
                                            <Badge variant="secondary">{c.count}</Badge>
                                        </div>
                                        <ul className="text-muted-foreground list-disc space-y-1 pl-4">
                                            {c.samples.map((s, idx) => (
                                                <li key={idx} className="line-clamp-2">
                                                    {s}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
