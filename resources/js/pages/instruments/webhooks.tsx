import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { Plus, RefreshCw, Trash2, Webhook } from 'lucide-react';
import { FormEventHandler } from 'react';

interface DeliveryItem {
    id: number;
    submission_id: string | null;
    event_type: string;
    response_status: number | null;
    attempts: number;
    delivered_at: string | null;
}

interface EndpointItem {
    id: string;
    url: string;
    events: string[];
    is_active: boolean;
    deliveries: DeliveryItem[];
}

interface Props {
    workspace: { id: string; name: string };
    instrument: { id: string; title: string; slug: string };
    endpoints: EndpointItem[];
    new_secret: string | null;
}

export default function InstrumentWebhooks({ workspace, instrument, endpoints, new_secret }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
        { title: 'Webhooks', href: `/instruments/${instrument.id}/webhooks` },
    ];

    const { data, setData, post, processing, errors, reset } = useForm({
        url: '',
    });

    const addEndpoint: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('instruments.webhooks.store', instrument.id), {
            onSuccess: () => reset(),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Webhooks — ${instrument.title}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Webhooks firmados (HMAC-SHA256)</h1>
                    <p className="text-muted-foreground text-sm">
                        Recibe notificaciones en tiempo real al completarse cada envío con cabecera `X-Webhook-Signature`.
                    </p>
                </div>

                {new_secret && (
                    <Card className="border-amber-400 bg-amber-50 dark:bg-amber-950/40">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm">Secreto generado (guárdalo ahora, no se volverá a mostrar)</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <code className="block break-all rounded bg-black/5 p-2 font-mono text-xs dark:bg-white/10">
                                {new_secret}
                            </code>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Añadir endpoint</CardTitle>
                        <CardDescription>Evento suscrito: `submission.completed`.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={addEndpoint} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                            <div className="grid flex-1 gap-1.5">
                                <Label htmlFor="wh-url">URL de destino (HTTPS)</Label>
                                <Input
                                    id="wh-url"
                                    type="url"
                                    value={data.url}
                                    onChange={(e) => setData('url', e.target.value)}
                                    placeholder="https://n8n.mi-dominio.com/webhook/encuestas"
                                    required
                                />
                                <InputError message={errors.url} />
                            </div>
                            <Button type="submit" disabled={processing}>
                                <Plus className="mr-2 h-4 w-4" />
                                Crear webhook
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <div className="space-y-4">
                    {endpoints.length === 0 ? (
                        <Card>
                            <CardContent className="text-muted-foreground py-10 text-center text-sm">
                                No hay webhooks configurados para este instrumento.
                            </CardContent>
                        </Card>
                    ) : (
                        endpoints.map((ep) => (
                            <Card key={ep.id}>
                                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                                    <div className="min-w-0">
                                        <CardTitle className="flex items-center gap-2 text-sm font-mono">
                                            <Webhook className="h-4 w-4 shrink-0" />
                                            <span className="truncate">{ep.url}</span>
                                        </CardTitle>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={ep.is_active ? 'default' : 'outline'}
                                            onClick={() => router.patch(route('instruments.webhooks.toggle', [instrument.id, ep.id]))}
                                        >
                                            {ep.is_active ? 'Activo' : 'Inactivo'}
                                        </Button>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => router.delete(route('instruments.webhooks.destroy', [instrument.id, ep.id]))}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {ep.deliveries.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Sin entregas registradas.</p>
                                    ) : (
                                        <div className="space-y-1.5 text-xs">
                                            {ep.deliveries.map((d) => (
                                                <div key={d.id} className="flex items-center justify-between border-t pt-1.5">
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant={d.response_status && d.response_status < 300 ? 'default' : 'destructive'}>
                                                            HTTP {d.response_status ?? 'ERR'}
                                                        </Badge>
                                                        <span className="font-mono">{d.event_type}</span>
                                                        <span className="text-muted-foreground">({d.attempts} intentos)</span>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-7 text-xs"
                                                        onClick={() => router.post(route('instruments.webhooks.retry', [instrument.id, d.id]))}
                                                    >
                                                        <RefreshCw className="mr-1 h-3 w-3" />
                                                        Reenviar
                                                    </Button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
