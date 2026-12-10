import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { FileText, Plus, Users } from 'lucide-react';
import { FormEventHandler } from 'react';

interface WorkspaceDetail {
    id: string;
    name: string;
    slug: string;
    role: string | null;
    role_label: string | null;
}

interface Permissions {
    can_design: boolean;
    can_manage_members: boolean;
    can_audit: boolean;
    can_view_data: boolean;
}

interface InstrumentItem {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    status: string;
    submissions_count: number;
    versions_count: number;
}

interface Props {
    workspace: WorkspaceDetail;
    permissions: Permissions;
    instruments: InstrumentItem[];
}

export default function WorkspaceShow({ workspace, permissions, instruments }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
    ];

    const { data, setData, post, processing, errors, reset } = useForm({
        title: '',
        description: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('workspaces.instruments.store', workspace.id), {
            onSuccess: () => reset(),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={workspace.name} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">{workspace.name}</h1>
                            {workspace.role_label && <Badge variant="secondary">{workspace.role_label}</Badge>}
                        </div>
                        <p className="text-muted-foreground font-mono text-xs">{workspace.slug}</p>
                    </div>
                    <Button variant="outline" asChild>
                        <Link href={route('workspaces.members.index', workspace.id)}>
                            <Users className="mr-2 h-4 w-4" />
                            Miembros y roles
                        </Link>
                    </Button>
                </div>

                {permissions.can_design && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Nuevo instrumento</CardTitle>
                            <CardDescription>Crea un borrador de encuesta o escala de evaluación.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={submit} className="grid gap-3 md:grid-cols-3 md:items-end">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="instrument-title">Título</Label>
                                    <Input
                                        id="instrument-title"
                                        value={data.title}
                                        onChange={(e) => setData('title', e.target.value)}
                                        placeholder="Ej. Escala de Burnout 2026"
                                        required
                                    />
                                    <InputError message={errors.title} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="instrument-description">Descripción (opcional)</Label>
                                    <Input
                                        id="instrument-description"
                                        value={data.description}
                                        onChange={(e) => setData('description', e.target.value)}
                                        placeholder="Objetivo o población objetivo"
                                    />
                                    <InputError message={errors.description} />
                                </div>
                                <Button type="submit" disabled={processing}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Crear borrador
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {instruments.length === 0 ? (
                        <Card className="md:col-span-2 lg:col-span-3">
                            <CardContent className="text-muted-foreground py-12 text-center text-sm">
                                Este workspace todavía no tiene instrumentos.
                            </CardContent>
                        </Card>
                    ) : (
                        instruments.map((instrument) => (
                            <Link key={instrument.id} href={route('instruments.show', instrument.id)}>
                                <Card className="hover:border-primary/50 h-full transition-colors">
                                    <CardHeader className="flex flex-row items-start justify-between gap-2">
                                        <div>
                                            <CardTitle className="text-base">{instrument.title}</CardTitle>
                                            <CardDescription className="line-clamp-2">
                                                {instrument.description || 'Sin descripción'}
                                            </CardDescription>
                                        </div>
                                        <Badge variant={instrument.status === 'published' ? 'default' : 'outline'}>
                                            {instrument.status}
                                        </Badge>
                                    </CardHeader>
                                    <CardContent className="text-muted-foreground flex items-center gap-4 text-xs">
                                        <span className="flex items-center gap-1">
                                            <FileText className="h-3.5 w-3.5" />v{instrument.versions_count}
                                        </span>
                                        <span>{instrument.submissions_count} respuestas</span>
                                    </CardContent>
                                </Card>
                            </Link>
                        ))
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
