import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { Trash2, UserPlus } from 'lucide-react';
import { FormEventHandler } from 'react';

interface MemberItem {
    id: number;
    name: string;
    email: string;
    role: string;
    role_label: string;
}

interface RoleOption {
    value: string;
    label: string;
}

interface Props {
    workspace: {
        id: string;
        name: string;
        slug: string;
    };
    members: MemberItem[];
    roles: RoleOption[];
    can_manage_members: boolean;
}

export default function WorkspaceMembers({ workspace, members, roles, can_manage_members }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Espacios de trabajo', href: '/workspaces' },
        { title: workspace.name, href: `/workspaces/${workspace.id}` },
        { title: 'Miembros', href: `/workspaces/${workspace.id}/members` },
    ];

    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        role: 'editor',
    });

    const addMember: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('workspaces.members.store', workspace.id), {
            onSuccess: () => reset('email'),
        });
    };

    const changeRole = (userId: number, role: string) => {
        router.patch(route('workspaces.members.update', [workspace.id, userId]), { role });
    };

    const removeMember = (userId: number) => {
        router.delete(route('workspaces.members.destroy', [workspace.id, userId]));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Miembros — ${workspace.name}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Miembros y roles RBAC</h1>
                    <p className="text-muted-foreground text-sm">
                        Controla qué usuarios pueden diseñar, auditar o analizar instrumentos en {workspace.name}.
                    </p>
                </div>

                {can_manage_members && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Añadir miembro existente</CardTitle>
                            <CardDescription>Ingresa el correo de una cuenta registrada y su rol en este workspace.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={addMember} className="grid gap-3 md:grid-cols-3 md:items-end">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="member-email">Correo electrónico</Label>
                                    <Input
                                        id="member-email"
                                        type="email"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        placeholder="investigador@ejemplo.org"
                                        required
                                    />
                                    <InputError message={errors.email} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="member-role">Rol</Label>
                                    <select
                                        id="member-role"
                                        value={data.role}
                                        onChange={(e) => setData('role', e.target.value)}
                                        className="border-input bg-background flex h-9 w-full rounded-md border px-3 py-1 text-sm"
                                    >
                                        {roles.map((r) => (
                                            <option key={r.value} value={r.value}>
                                                {r.label} ({r.value})
                                            </option>
                                        ))}
                                    </select>
                                    <InputError message={errors.role} />
                                </div>
                                <Button type="submit" disabled={processing}>
                                    <UserPlus className="mr-2 h-4 w-4" />
                                    Añadir miembro
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Miembros actuales ({members.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="divide-y">
                        {members.map((member) => (
                            <div key={member.id} className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                                <div>
                                    <p className="font-medium">{member.name}</p>
                                    <p className="text-muted-foreground text-sm">{member.email}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    {can_manage_members ? (
                                        <>
                                            <select
                                                aria-label={`Rol de ${member.name}`}
                                                value={member.role}
                                                onChange={(e) => changeRole(member.id, e.target.value)}
                                                className="border-input bg-background h-8 rounded-md border px-2 text-sm"
                                            >
                                                {roles.map((r) => (
                                                    <option key={r.value} value={r.value}>
                                                        {r.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => removeMember(member.id)}
                                                title="Quitar miembro"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </>
                                    ) : (
                                        <Badge variant="secondary">{member.role_label}</Badge>
                                    )}
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
