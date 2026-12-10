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

interface WorkspaceItem {
    id: string;
    name: string;
    slug: string;
    role: string;
    role_label: string;
    instruments_count: number;
    users_count: number;
}

interface Props {
    workspaces: WorkspaceItem[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Workspaces', href: '/workspaces' },
];

export default function WorkspacesIndex({ workspaces }: Props) {
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('workspaces.store'), {
            onSuccess: () => reset(),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Workspaces" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Workspaces</h1>
                        <p className="text-muted-foreground text-sm">
                            Espacios de trabajo para organizar tus instrumentos de investigación y equipos.
                        </p>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Crear nuevo workspace</CardTitle>
                        <CardDescription>Quedarás asignado automáticamente como propietario (owner).</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                            <div className="grid flex-1 gap-1.5">
                                <Label htmlFor="workspace-name">Nombre del workspace</Label>
                                <Input
                                    id="workspace-name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Ej. Laboratorio de Psicometría"
                                    required
                                />
                                <InputError message={errors.name} />
                            </div>
                            <Button type="submit" disabled={processing}>
                                <Plus className="mr-2 h-4 w-4" />
                                Crear workspace
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {workspaces.length === 0 ? (
                    <Card>
                        <CardContent className="text-muted-foreground py-12 text-center text-sm">
                            Aún no perteneces a ningún workspace. Crea el primero arriba para empezar.
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {workspaces.map((workspace) => (
                            <Link key={workspace.id} href={route('workspaces.show', workspace.id)}>
                                <Card className="hover:border-primary/50 h-full transition-colors">
                                    <CardHeader className="flex flex-row items-start justify-between gap-2">
                                        <div>
                                            <CardTitle className="text-lg">{workspace.name}</CardTitle>
                                            <CardDescription className="font-mono text-xs">{workspace.slug}</CardDescription>
                                        </div>
                                        <Badge variant="secondary">{workspace.role_label}</Badge>
                                    </CardHeader>
                                    <CardContent className="text-muted-foreground flex items-center gap-4 text-sm">
                                        <span className="flex items-center gap-1.5">
                                            <FileText className="h-4 w-4" />
                                            {workspace.instruments_count} instrumentos
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <Users className="h-4 w-4" />
                                            {workspace.users_count} miembros
                                        </span>
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
