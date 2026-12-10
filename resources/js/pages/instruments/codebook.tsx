import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { ArrowDownUp, BookOpen, Copy } from 'lucide-react';
import { useState } from 'react';

interface CodebookVariable {
    variable_code: string;
    label: string;
    type: string;
    dimension_code: string | null;
    is_reversed: boolean;
    weight: number;
    min: number | null;
    max: number | null;
    value_labels: Record<string, string>;
    missing_code: number;
}

interface Props {
    workspace: { id: string; name: string };
    instrument: { id: string; title: string; slug: string };
    versions: { id: string; version_number: number; published_at: string | null }[];
    selected_version: {
        id: string;
        version_number: number;
        published_at: string | null;
        codebook_snapshot: {
            dimensions?: { code: string; name: string; aggregation: string }[];
            variables?: CodebookVariable[];
        };
    } | null;
}

export default function InstrumentCodebook({ workspace, instrument, versions, selected_version }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Codebook', href: `/instruments/${instrument.id}/codebook` },
    ];

    const [copied, setCopied] = useState(false);

    const copyJson = async () => {
        if (!selected_version) return;
        await navigator.clipboard.writeText(JSON.stringify(selected_version.codebook_snapshot, null, 2));
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const variables = selected_version?.codebook_snapshot?.variables ?? [];
    const dimensions = selected_version?.codebook_snapshot?.dimensions ?? [];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Codebook — ${instrument.title}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <BookOpen className="h-5 w-5" />
                            Diccionario de Datos (Codebook)
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            Snapshot inmutable compilado automáticamente en cada publicación.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        {versions.length > 0 && (
                            <select
                                value={selected_version?.version_number ?? ''}
                                onChange={(e) =>
                                    router.get(route('instruments.codebook', instrument.id), { version: e.target.value })
                                }
                                className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                            >
                                {versions.map((v) => (
                                    <option key={v.id} value={v.version_number}>
                                        Versión v{v.version_number}
                                    </option>
                                ))}
                            </select>
                        )}
                        {selected_version && (
                            <Button type="button" variant="outline" size="sm" onClick={() => void copyJson()}>
                                <Copy className="mr-1.5 h-3.5 w-3.5" />
                                {copied ? 'JSON copiado' : 'Copiar JSON'}
                            </Button>
                        )}
                    </div>
                </div>

                {!selected_version ? (
                    <Card>
                        <CardContent className="text-muted-foreground py-12 text-center text-sm">
                            Este instrumento todavía no ha sido publicado. Publica la v1 desde el constructor para generar su Codebook.
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        {dimensions.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">Dimensiones ({dimensions.length})</CardTitle>
                                </CardHeader>
                                <CardContent className="flex flex-wrap gap-2">
                                    {dimensions.map((d) => (
                                        <Badge key={d.code} variant="secondary" className="font-mono text-xs">
                                            {d.code} — {d.name} ({d.aggregation})
                                        </Badge>
                                    ))}
                                </CardContent>
                            </Card>
                        )}

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Variables — v{selected_version.version_number} ({variables.length})
                                </CardTitle>
                                <CardDescription>Código de valor faltante estándar: -99</CardDescription>
                            </CardHeader>
                            <CardContent className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="border-b text-left">
                                            <th className="py-2 pr-3">Variable</th>
                                            <th className="py-2 pr-3">Etiqueta</th>
                                            <th className="py-2 pr-3">Tipo</th>
                                            <th className="py-2 pr-3">Dimensión</th>
                                            <th className="py-2 pr-3">Rango / Inv.</th>
                                            <th className="py-2">Etiquetas de valor</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {variables.map((v) => (
                                            <tr key={v.variable_code} className="border-b last:border-b-0">
                                                <td className="py-2.5 pr-3 font-mono font-semibold">{v.variable_code}</td>
                                                <td className="py-2.5 pr-3">{v.label}</td>
                                                <td className="text-muted-foreground py-2.5 pr-3 font-mono">{v.type}</td>
                                                <td className="py-2.5 pr-3">
                                                    {v.dimension_code ? (
                                                        <Badge variant="outline" className="font-mono text-[11px]">
                                                            {v.dimension_code}
                                                        </Badge>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td className="py-2.5 pr-3">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-mono">
                                                            {v.min !== null && v.max !== null ? `${v.min}–${v.max}` : '—'}
                                                        </span>
                                                        {v.is_reversed && (
                                                            <Badge variant="outline" className="text-[10px]">
                                                                <ArrowDownUp className="mr-0.5 h-3 w-3" />
                                                                Inv
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="text-muted-foreground py-2.5 font-mono text-[11px]">
                                                    {Object.entries(v.value_labels ?? {})
                                                        .map(([k, lbl]) => `${k}=${lbl}`)
                                                        .join(' | ') || '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </>
                )}
            </div>
        </AppLayout>
    );
}
