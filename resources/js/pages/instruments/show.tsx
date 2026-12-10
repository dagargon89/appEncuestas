import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { BarChart3, BookOpen, Eye, FileSpreadsheet, KeyRound, PenLine, Save, Trash2, Webhook } from 'lucide-react';
import { FormEventHandler } from 'react';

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
        description: string | null;
        status: string;
    };
    permissions: {
        can_design: boolean;
        can_manage_integrations: boolean;
        can_audit: boolean;
        can_view_data: boolean;
    };
}

export default function InstrumentShow({ workspace, instrument, permissions }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: instrument.title, href: `/instruments/${instrument.id}` },
    ];

    const { data, setData, patch, processing, errors } = useForm({
        title: instrument.title,
        description: instrument.description ?? '',
    });

    const save: FormEventHandler = (e) => {
        e.preventDefault();
        patch(route('instruments.update', instrument.id));
    };

    const remove = () => {
        if (confirm('¿Eliminar este instrumento y sus datos asociados?')) {
            router.delete(route('instruments.destroy', instrument.id));
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={instrument.title} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">{instrument.title}</h1>
                            <Badge variant={instrument.status === 'published' ? 'default' : 'outline'}>
                                {instrument.status}
                            </Badge>
                        </div>
                        <p className="text-muted-foreground font-mono text-xs">{instrument.slug}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <Link href={route('instruments.analytics', instrument.id)}>
                                <BarChart3 className="mr-2 h-4 w-4" />
                                Analítica y ZIP
                            </Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href={route('instruments.submissions.index', instrument.id)}>
                                <FileSpreadsheet className="mr-2 h-4 w-4" />
                                Respuestas
                            </Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href={route('instruments.codebook', instrument.id)}>
                                <BookOpen className="mr-2 h-4 w-4" />
                                Codebook
                            </Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href={route('instruments.preview', instrument.id)}>
                                <Eye className="mr-2 h-4 w-4" />
                                Vista previa
                            </Link>
                        </Button>
                        {permissions.can_manage_integrations && (
                            <>
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={route('instruments.tokens.index', instrument.id)}>
                                        <KeyRound className="mr-2 h-4 w-4" />
                                        Tokens
                                    </Link>
                                </Button>
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={route('instruments.webhooks.index', instrument.id)}>
                                        <Webhook className="mr-2 h-4 w-4" />
                                        Webhooks
                                    </Link>
                                </Button>
                            </>
                        )}
                        {permissions.can_design && (
                            <>
                                <Button size="sm" asChild>
                                    <Link href={route('instruments.builder', instrument.id)}>
                                        <PenLine className="mr-2 h-4 w-4" />
                                        Abrir constructor
                                    </Link>
                                </Button>
                                <Button variant="destructive" size="sm" onClick={remove}>
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Eliminar
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Propiedades del instrumento</CardTitle>
                        <CardDescription>
                            {permissions.can_design
                                ? 'Edita los metadatos básicos del borrador. El editor por bloques (Tiptap) se habilitará en Sprint 2.'
                                : 'Tu rol en este workspace es de solo lectura para la edición de instrumentos.'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={save} className="grid max-w-xl gap-4">
                            <div className="grid gap-1.5">
                                <Label htmlFor="title">Título</Label>
                                <Input
                                    id="title"
                                    value={data.title}
                                    onChange={(e) => setData('title', e.target.value)}
                                    disabled={!permissions.can_design}
                                    required
                                />
                                <InputError message={errors.title} />
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="description">Descripción</Label>
                                <Input
                                    id="description"
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    disabled={!permissions.can_design}
                                />
                                <InputError message={errors.description} />
                            </div>
                            {permissions.can_design && (
                                <div>
                                    <Button type="submit" disabled={processing}>
                                        <Save className="mr-2 h-4 w-4" />
                                        Guardar cambios
                                    </Button>
                                </div>
                            )}
                        </form>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
