import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';
import { AlertTriangle, BarChart3, Download } from 'lucide-react';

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
        { title: 'Workspaces', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Analítica', href: `/instruments/${instrument.id}/analytics` },
    ];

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
            </div>
        </AppLayout>
    );
}
