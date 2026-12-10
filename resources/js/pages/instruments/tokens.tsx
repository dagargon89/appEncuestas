import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { Download, KeyRound, Plus } from 'lucide-react';
import { FormEventHandler } from 'react';

interface TokenItem {
    id: string;
    token_code: string;
    subject_hash: string | null;
    wave: string | null;
    max_uses: number;
    uses_count: number;
    expires_at: string | null;
    url: string;
}

interface Props {
    workspace: { id: string; name: string };
    instrument: { id: string; title: string; slug: string; require_token: boolean };
    tokens: TokenItem[];
}

export default function InstrumentTokens({ workspace, instrument, tokens }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Tokens', href: `/instruments/${instrument.id}/tokens` },
    ];

    const { data, setData, post, processing, errors, reset } = useForm({
        count: 10,
        wave: 'baseline',
        max_uses: 1,
        subjects_text: '',
    });

    const generate: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('instruments.tokens.store', instrument.id), {
            onSuccess: () => reset('subjects_text'),
        });
    };

    const toggleRequire = (checked: boolean) => {
        router.patch(route('instruments.tokens.require', instrument.id), {
            require_token: checked,
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Tokens — ${instrument.title}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Tokens longitudinales anónimos</h1>
                        <p className="text-muted-foreground text-sm">
                            Genera enlaces únicos por ola (`wave`) con `subject_hash` irreversible (SHA-256 con sal).
                        </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <a href={route('instruments.tokens.export', instrument.id)}>
                            <Download className="mr-2 h-4 w-4" />
                            Exportar CSV
                        </a>
                    </Button>
                </div>

                <Card>
                    <CardContent className="flex items-center justify-between py-4">
                        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                            <Checkbox
                                checked={instrument.require_token}
                                onCheckedChange={(c) => toggleRequire(Boolean(c))}
                            />
                            <span>Exigir token válido para responder esta encuesta (`require_token`)</span>
                        </label>
                        <Badge variant={instrument.require_token ? 'default' : 'secondary'}>
                            {instrument.require_token ? 'Acceso restringido' : 'Acceso abierto'}
                        </Badge>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Generar lote de tokens</CardTitle>
                        <CardDescription>
                            Si ingresas identificadores externos (uno por línea), se generará un `subject_hash` anónimo sin guardar los identificadores originales.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={generate} className="grid gap-4 md:grid-cols-3">
                            <div className="grid gap-1.5">
                                <Label htmlFor="tok-wave">Ola (`wave`)</Label>
                                <Input
                                    id="tok-wave"
                                    value={data.wave}
                                    onChange={(e) => setData('wave', e.target.value)}
                                    placeholder="baseline / post-test"
                                />
                                <InputError message={errors.wave} />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="tok-count">Cantidad (si no hay lista)</Label>
                                <Input
                                    id="tok-count"
                                    type="number"
                                    min={1}
                                    max={500}
                                    value={data.count}
                                    onChange={(e) => setData('count', Number(e.target.value))}
                                />
                                <InputError message={errors.count} />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="tok-max">Usos máximos</Label>
                                <Input
                                    id="tok-max"
                                    type="number"
                                    min={1}
                                    max={100}
                                    value={data.max_uses}
                                    onChange={(e) => setData('max_uses', Number(e.target.value))}
                                />
                                <InputError message={errors.max_uses} />
                            </div>
                            <div className="grid gap-1.5 md:col-span-3">
                                <Label htmlFor="tok-subjects">Identificadores externos opcionales (uno por línea, no se almacenan)</Label>
                                <textarea
                                    id="tok-subjects"
                                    rows={3}
                                    value={data.subjects_text}
                                    onChange={(e) => setData('subjects_text', e.target.value)}
                                    placeholder="sujeto_001&#10;sujeto_002"
                                    className="border-input bg-background w-full rounded-md border p-2 font-mono text-xs"
                                />
                            </div>
                            <div>
                                <Button type="submit" disabled={processing}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Generar lote
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <KeyRound className="h-4 w-4" />
                            Tokens generados ({tokens.length})
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b text-left">
                                    <th className="py-2 pr-3">Token</th>
                                    <th className="py-2 pr-3">Ola</th>
                                    <th className="py-2 pr-3">Usos</th>
                                    <th className="py-2 pr-3">Subject Hash</th>
                                    <th className="py-2">Enlace</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tokens.map((t) => (
                                    <tr key={t.id} className="border-b last:border-b-0">
                                        <td className="py-2 pr-3 font-mono font-medium">{t.token_code}</td>
                                        <td className="py-2 pr-3">{t.wave || '—'}</td>
                                        <td className="py-2 pr-3">
                                            {t.uses_count} / {t.max_uses}
                                        </td>
                                        <td className="text-muted-foreground py-2 pr-3 font-mono">
                                            {t.subject_hash ? `${t.subject_hash.slice(0, 12)}…` : '—'}
                                        </td>
                                        <td className="py-2">
                                            <a href={t.url} target="_blank" rel="noreferrer" className="text-primary underline">
                                                Abrir enlace
                                            </a>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
