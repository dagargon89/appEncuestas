import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowUpRight,
    BarChart3,
    Briefcase,
    CheckCircle2,
    Clock,
    ExternalLink,
    FileEdit,
    FileText,
    Pencil,
    Users,
    Webhook,
} from 'lucide-react';

interface WorkspaceSummary {
    id: string;
    name: string;
    slug: string;
    role: string;
    role_label: string;
    instruments_count: number;
    users_count: number;
}

interface DashboardKpis {
    workspaces_count: number;
    instruments_total: number;
    instruments_published: number;
    instruments_draft: number;
    submissions_total: number;
    submissions_completed: number;
    completion_rate: number;
    submissions_last_7_days: number;
}

interface DailyActivityPoint {
    date: string;
    label: string;
    started: number;
    completed: number;
}

interface FailedWebhookInstrument {
    instrument_id: string;
    instrument_title: string;
    failed_count: number;
}

interface DraftInstrumentAlert {
    id: string;
    title: string;
    workspace_name: string;
    can_design: boolean;
}

interface DashboardAlerts {
    pending_users_count: number;
    failed_webhooks_count: number;
    failed_webhook_instruments: FailedWebhookInstrument[];
    draft_instruments: DraftInstrumentAlert[];
}

interface RecentInstrument {
    id: string;
    title: string;
    slug: string;
    status: string;
    status_label: string;
    workspace_id: string;
    workspace_name: string;
    submissions_count: number;
    completed_count: number;
    updated_at: string | null;
    can_design: boolean;
}

interface RecentSubmission {
    id: string;
    instrument_id: string;
    instrument_title: string;
    status: string;
    status_label: string;
    started_at: string | null;
    completed_at: string | null;
}

interface Props {
    selected_workspace_id: string | null;
    workspaces: WorkspaceSummary[];
    kpis: DashboardKpis;
    daily_activity: DailyActivityPoint[];
    alerts: DashboardAlerts;
    recent_instruments: RecentInstrument[];
    recent_submissions: RecentSubmission[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Panel general',
        href: '/dashboard',
    },
];

function formatDate(iso: string | null): string {
    if (!iso) return '—';

    return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(iso));
}

function instrumentBadgeVariant(status: string): 'default' | 'secondary' | 'outline' {
    if (status === 'published') return 'default';
    if (status === 'draft') return 'secondary';
    return 'outline';
}

function submissionBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' {
    if (status === 'completed') return 'default';
    if (status === 'abandoned') return 'destructive';
    return 'secondary';
}

export default function Dashboard({
    selected_workspace_id,
    workspaces,
    kpis,
    daily_activity,
    alerts,
    recent_instruments,
    recent_submissions,
}: Props) {
    const maxDailyValue = Math.max(1, ...daily_activity.map((point) => Math.max(point.started, point.completed)));
    const hasAlerts =
        alerts.pending_users_count > 0 || alerts.failed_webhooks_count > 0 || alerts.draft_instruments.length > 0;

    const handleWorkspaceFilter = (value: string) => {
        router.get(
            route('dashboard'),
            value === 'all' ? {} : { workspace: value },
            {
                preserveScroll: true,
                preserveState: true,
            },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Panel general" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Panel general</h1>
                        <p className="text-muted-foreground text-sm">
                            Resumen operativo de tus espacios de trabajo, encuestas y respuestas recientes.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {workspaces.length > 0 && (
                            <Select value={selected_workspace_id ?? 'all'} onValueChange={handleWorkspaceFilter}>
                                <SelectTrigger className="w-[230px]" aria-label="Filtrar por espacio de trabajo">
                                    <SelectValue placeholder="Todos los espacios" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todos los espacios ({workspaces.length})</SelectItem>
                                    {workspaces.map((workspace) => (
                                        <SelectItem key={workspace.id} value={workspace.id}>
                                            {workspace.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                        <Button asChild variant="outline">
                            <Link href={route('workspaces.index')}>
                                <Briefcase className="mr-2 h-4 w-4" />
                                Espacios de trabajo
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* KPIs */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-muted-foreground text-sm font-medium">Espacios de trabajo</CardTitle>
                            <Briefcase className="text-primary h-4 w-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-display text-3xl font-bold">{kpis.workspaces_count}</div>
                            <p className="text-muted-foreground mt-1 text-xs">
                                {selected_workspace_id ? 'Filtro activo en 1 espacio' : 'Espacios donde participas'}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-muted-foreground text-sm font-medium">Instrumentos</CardTitle>
                            <FileText className="text-primary h-4 w-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-display text-3xl font-bold">{kpis.instruments_total}</div>
                            <p className="text-muted-foreground mt-1 text-xs">
                                {kpis.instruments_published} publicados · {kpis.instruments_draft} borradores
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-muted-foreground text-sm font-medium">Respuestas completadas</CardTitle>
                            <CheckCircle2 className="text-primary h-4 w-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-display text-3xl font-bold">{kpis.submissions_completed}</div>
                            <p className="text-muted-foreground mt-1 text-xs">
                                {kpis.completion_rate}% de finalización ({kpis.submissions_total} iniciadas)
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-muted-foreground text-sm font-medium">Últimos 7 días</CardTitle>
                            <Activity className="text-primary h-4 w-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-display text-3xl font-bold">{kpis.submissions_last_7_days}</div>
                            <p className="text-muted-foreground mt-1 text-xs">Respuestas completadas esta semana</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Gráfica 14 días + Alertas */}
                <div className="grid gap-6 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                            <div>
                                <CardTitle className="text-base">Actividad de respuestas (últimos 14 días)</CardTitle>
                                <CardDescription>Comparativa diaria entre envíos iniciados y completados.</CardDescription>
                            </div>
                            <div className="flex items-center gap-4 text-xs">
                                <span className="flex items-center gap-1.5">
                                    <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--chart-2)]/40" />
                                    Iniciadas
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--chart-1)]" />
                                    Completadas
                                </span>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="flex h-48 items-end gap-1.5 pt-4 sm:gap-2">
                                {daily_activity.map((point) => {
                                    const startedPct = Math.round((point.started / maxDailyValue) * 100);
                                    const completedPct = Math.round((point.completed / maxDailyValue) * 100);

                                    return (
                                        <div
                                            key={point.date}
                                            className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                                            title={`${point.label}: ${point.completed} completadas / ${point.started} iniciadas`}
                                        >
                                            <div className="flex h-full w-full items-end justify-center gap-0.5">
                                                <div
                                                    className="w-1/2 max-w-3 rounded-t-sm bg-[var(--chart-2)]/35 transition-all group-hover:bg-[var(--chart-2)]/60"
                                                    style={{ height: `${point.started > 0 ? Math.max(8, startedPct) : 2}%` }}
                                                />
                                                <div
                                                    className="w-1/2 max-w-3 rounded-t-sm bg-[var(--chart-1)] transition-all group-hover:opacity-90"
                                                    style={{ height: `${point.completed > 0 ? Math.max(8, completedPct) : 2}%` }}
                                                />
                                            </div>
                                            <span className="text-muted-foreground font-mono text-[10px]">{point.label}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Estado y alertas</CardTitle>
                            <CardDescription>Elementos que requieren tu atención reciente.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {!hasAlerts ? (
                                <div className="bg-accent/60 border-border flex items-start gap-3 rounded-lg border p-3.5 text-sm">
                                    <CheckCircle2 className="text-primary mt-0.5 h-5 w-5 shrink-0" />
                                    <div>
                                        <p className="font-medium">Todo al día</p>
                                        <p className="text-muted-foreground text-xs">
                                            No hay webhooks fallidos ni borradores pendientes en este alcance.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    {alerts.pending_users_count > 0 && (
                                        <div className="border-primary/40 bg-accent/60 space-y-2 rounded-lg border p-3">
                                            <div className="flex items-center justify-between gap-2 text-sm font-medium">
                                                <span className="flex items-center gap-2">
                                                    <Users className="text-primary h-4 w-4" />
                                                    {alerts.pending_users_count}{' '}
                                                    {alerts.pending_users_count === 1
                                                        ? 'usuario pendiente de aprobación'
                                                        : 'usuarios pendientes de aprobación'}
                                                </span>
                                                <Link
                                                    href={route('admin.users.index', { status: 'pending' })}
                                                    className="text-primary inline-flex shrink-0 items-center gap-0.5 text-xs font-medium hover:underline"
                                                >
                                                    Revisar
                                                    <ArrowUpRight className="h-3 w-3" />
                                                </Link>
                                            </div>
                                        </div>
                                    )}

                                    {alerts.failed_webhooks_count > 0 && (
                                        <div className="border-destructive/30 bg-destructive/10 space-y-2 rounded-lg border p-3">
                                            <div className="flex items-center gap-2 text-sm font-medium">
                                                <Webhook className="text-destructive h-4 w-4" />
                                                <span>
                                                    {alerts.failed_webhooks_count}{' '}
                                                    {alerts.failed_webhooks_count === 1
                                                        ? 'entrega de webhook fallida'
                                                        : 'entregas de webhook fallidas'}{' '}
                                                    (7 días)
                                                </span>
                                            </div>
                                            <ul className="space-y-1.5 text-xs">
                                                {alerts.failed_webhook_instruments.map((item) => (
                                                    <li key={item.instrument_id} className="flex items-center justify-between gap-2">
                                                        <span className="truncate">{item.instrument_title}</span>
                                                        <Link
                                                            href={route('instruments.webhooks.index', item.instrument_id)}
                                                            className="text-primary inline-flex shrink-0 items-center gap-0.5 font-medium hover:underline"
                                                        >
                                                            Revisar ({item.failed_count})
                                                            <ArrowUpRight className="h-3 w-3" />
                                                        </Link>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {alerts.draft_instruments.length > 0 && (
                                        <div className="border-border bg-muted/50 space-y-2 rounded-lg border p-3">
                                            <div className="flex items-center gap-2 text-sm font-medium">
                                                <AlertTriangle className="text-primary h-4 w-4" />
                                                <span>Borradores sin publicar</span>
                                            </div>
                                            <ul className="space-y-1.5 text-xs">
                                                {alerts.draft_instruments.map((draft) => (
                                                    <li key={draft.id} className="flex items-center justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="truncate font-medium">{draft.title}</p>
                                                            <p className="text-muted-foreground truncate">{draft.workspace_name}</p>
                                                        </div>
                                                        <Link
                                                            href={
                                                                draft.can_design
                                                                    ? route('instruments.builder', draft.id)
                                                                    : route('instruments.show', draft.id)
                                                            }
                                                            className="text-primary inline-flex shrink-0 items-center gap-0.5 font-medium hover:underline"
                                                        >
                                                            {draft.can_design ? 'Editar' : 'Ver'}
                                                            <ArrowUpRight className="h-3 w-3" />
                                                        </Link>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Instrumentos recientes */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between gap-2">
                        <div>
                            <CardTitle className="text-base">Instrumentos recientes</CardTitle>
                            <CardDescription>Accesos directos a tus encuestas actualizadas recientemente.</CardDescription>
                        </div>
                        <Button asChild variant="ghost" size="sm">
                            <Link href={route('workspaces.index')}>
                                Ver todos
                                <ArrowUpRight className="ml-1 h-4 w-4" />
                            </Link>
                        </Button>
                    </CardHeader>
                    <CardContent>
                        {recent_instruments.length === 0 ? (
                            <div className="text-muted-foreground py-8 text-center text-sm">
                                Aún no tienes instrumentos creados. Entra a un espacio de trabajo para crear tu primera encuesta.
                            </div>
                        ) : (
                            <div className="divide-border divide-y">
                                {recent_instruments.map((instrument) => (
                                    <div
                                        key={instrument.id}
                                        className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 md:flex-row md:items-center"
                                    >
                                        <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href={route('instruments.show', instrument.id)}
                                                    className="font-medium hover:underline"
                                                >
                                                    {instrument.title}
                                                </Link>
                                                <Badge variant={instrumentBadgeVariant(instrument.status)}>
                                                    {instrument.status_label}
                                                </Badge>
                                            </div>
                                            <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs">
                                                <span>{instrument.workspace_name}</span>
                                                <span>·</span>
                                                <span>
                                                    {instrument.completed_count} completadas ({instrument.submissions_count} totales)
                                                </span>
                                                <span>·</span>
                                                <span className="inline-flex items-center gap-1">
                                                    <Clock className="h-3 w-3" />
                                                    {formatDate(instrument.updated_at)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {instrument.can_design && (
                                                <Button asChild size="sm" variant="outline">
                                                    <Link href={route('instruments.builder', instrument.id)}>
                                                        <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                                        Constructor
                                                    </Link>
                                                </Button>
                                            )}
                                            <Button asChild size="sm" variant="outline">
                                                <Link href={route('instruments.analytics', instrument.id)}>
                                                    <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
                                                    Analítica
                                                </Link>
                                            </Button>
                                            {instrument.status === 'published' && (
                                                <Button asChild size="sm" variant="ghost">
                                                    <a href={`/f/${instrument.slug}`} target="_blank" rel="noreferrer">
                                                        <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                                        Abrir
                                                    </a>
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Últimas respuestas + Espacios de trabajo */}
                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Últimas respuestas</CardTitle>
                            <CardDescription>Envíos recibidos más recientemente.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {recent_submissions.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">
                                    Todavía no se han registrado respuestas en tus instrumentos.
                                </p>
                            ) : (
                                <div className="divide-border divide-y">
                                    {recent_submissions.map((submission) => (
                                        <div key={submission.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium">{submission.instrument_title}</p>
                                                <p className="text-muted-foreground text-xs">
                                                    {formatDate(submission.completed_at ?? submission.started_at)}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-2">
                                                <Badge variant={submissionBadgeVariant(submission.status)}>
                                                    {submission.status_label}
                                                </Badge>
                                                <Button asChild size="sm" variant="ghost">
                                                    <Link
                                                        href={route('instruments.submissions.show', {
                                                            instrument: submission.instrument_id,
                                                            submission: submission.id,
                                                        })}
                                                    >
                                                        Ver
                                                    </Link>
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div>
                                <CardTitle className="text-base">Tus espacios de trabajo</CardTitle>
                                <CardDescription>Equipos y proyectos donde tienes acceso.</CardDescription>
                            </div>
                            <Button asChild size="sm" variant="outline">
                                <Link href={route('workspaces.index')}>
                                    <FileEdit className="mr-1.5 h-3.5 w-3.5" />
                                    Gestionar
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {workspaces.length === 0 ? (
                                <div className="text-muted-foreground py-6 text-center text-sm">
                                    Aún no perteneces a ningún espacio de trabajo.{' '}
                                    <Link href={route('workspaces.index')} className="text-primary font-medium hover:underline">
                                        Crear el primero
                                    </Link>
                                    .
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {workspaces.map((workspace) => (
                                        <Link
                                            key={workspace.id}
                                            href={route('workspaces.show', workspace.id)}
                                            className="border-border hover:border-primary/50 flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium">{workspace.name}</p>
                                                <div className="text-muted-foreground mt-0.5 flex items-center gap-3 text-xs">
                                                    <span className="inline-flex items-center gap-1">
                                                        <FileText className="h-3.5 w-3.5" />
                                                        {workspace.instruments_count} instrumentos
                                                    </span>
                                                    <span className="inline-flex items-center gap-1">
                                                        <Users className="h-3.5 w-3.5" />
                                                        {workspace.users_count} miembros
                                                    </span>
                                                </div>
                                            </div>
                                            <Badge variant="secondary">{workspace.role_label}</Badge>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
