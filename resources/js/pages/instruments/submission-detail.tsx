import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Download, Paperclip } from 'lucide-react';

interface FileItem {
    id: string;
    variable_code: string;
    original_name: string;
    mime_type: string;
    size_bytes: number;
    download_url: string;
}

interface Props {
    workspace: { id: string; name: string };
    instrument: { id: string; title: string };
    submission: {
        id: string;
        status: string;
        version_number: number | null;
        wave: string | null;
        subject_hash: string | null;
        started_at: string | null;
        completed_at: string | null;
        answers_raw: Record<string, unknown>;
        answers_coded: Record<string, unknown>;
        computed_scores: Record<string, number>;
        telemetry: {
            total_duration_ms?: number;
            quality_flags?: string[];
        };
        files: FileItem[];
    };
    can_audit: boolean;
}

export default function SubmissionDetail({ workspace, instrument, submission, can_audit }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Respuestas', href: `/instruments/${instrument.id}/submissions` },
        { title: submission.id.slice(0, 8), href: `/instruments/${instrument.id}/submissions/${submission.id}` },
    ];

    const allVarCodes = Array.from(
        new Set([...Object.keys(submission.answers_raw ?? {}), ...Object.keys(submission.answers_coded ?? {})]),
    );
    const flags = submission.telemetry?.quality_flags ?? [];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Envío ${submission.id.slice(0, 8)}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="font-mono text-xl font-semibold">{submission.id}</h1>
                            <Badge variant={submission.status === 'completed' ? 'default' : 'secondary'}>
                                {submission.status}
                            </Badge>
                            <Badge variant="outline">v{submission.version_number ?? 1}</Badge>
                        </div>
                        <p className="text-muted-foreground text-xs">
                            Duración: {Math.round((submission.telemetry?.total_duration_ms ?? 0) / 1000)} s
                            {submission.wave ? ` · Ola: ${submission.wave}` : ''}
                            {submission.subject_hash ? ` · Hash: ${submission.subject_hash.slice(0, 12)}…` : ''}
                        </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href={route('instruments.submissions.index', instrument.id)}>
                            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                            Volver al listado
                        </Link>
                    </Button>
                </div>

                {can_audit && flags.length > 0 && (
                    <Card className="border-destructive/50">
                        <CardContent className="flex items-center gap-2 py-3 text-xs">
                            <AlertTriangle className="text-destructive h-4 w-4" />
                            <span className="font-semibold">Banderas de calidad detectadas:</span>
                            {flags.map((f) => (
                                <Badge key={f} variant="destructive">
                                    {f}
                                </Badge>
                            ))}
                        </CardContent>
                    </Card>
                )}

                {Object.keys(submission.computed_scores ?? {}).length > 0 && (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {Object.entries(submission.computed_scores).map(([dim, score]) => (
                            <Card key={dim}>
                                <CardHeader className="pb-2">
                                    <CardDescription className="font-mono text-xs">{dim}</CardDescription>
                                    <CardTitle className="text-2xl">{score}</CardTitle>
                                </CardHeader>
                            </Card>
                        ))}
                    </div>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Respuestas (Crudo vs Codificado)</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b text-left">
                                    <th className="py-2 pr-3">Variable</th>
                                    <th className="py-2 pr-3">Valor crudo (`answers_raw`)</th>
                                    <th className="py-2">Valor codificado (`answers_coded`)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {allVarCodes.map((code) => (
                                    <tr key={code} className="border-b last:border-b-0">
                                        <td className="py-2 pr-3 font-mono font-semibold">{code}</td>
                                        <td className="py-2 pr-3 font-mono">
                                            {JSON.stringify(submission.answers_raw?.[code] ?? null)}
                                        </td>
                                        <td className="py-2 font-mono">
                                            {JSON.stringify(submission.answers_coded?.[code] ?? null)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>

                {submission.files.length > 0 && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Paperclip className="h-4 w-4" />
                                Archivos adjuntos (URL firmada temporal — 10 min)
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="divide-y text-xs">
                            {submission.files.map((file) => (
                                <div key={file.id} className="flex items-center justify-between py-2.5">
                                    <div>
                                        <p className="font-medium">{file.original_name}</p>
                                        <p className="text-muted-foreground font-mono">
                                            {file.variable_code} · {file.mime_type} · {Math.round(file.size_bytes / 1024)} KB
                                        </p>
                                    </div>
                                    <Button size="sm" variant="outline" asChild>
                                        <a href={file.download_url}>
                                            <Download className="mr-1.5 h-3.5 w-3.5" />
                                            Descargar
                                        </a>
                                    </Button>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
