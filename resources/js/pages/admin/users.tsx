import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { CheckCircle2, Clock, Shield, ShieldCheck, UserCheck, UserPlus, Users, UserX } from 'lucide-react';
import { FormEventHandler } from 'react';

interface ManagedUser {
    id: number;
    name: string;
    email: string;
    system_role: 'admin' | 'user';
    system_role_label: string;
    account_status: 'pending' | 'approved' | 'suspended';
    account_status_label: string;
    can_create_workspaces: boolean;
    workspaces_count: number;
    approved_at: string | null;
    created_at: string | null;
}

interface Counts {
    all: number;
    pending: number;
    approved: number;
    suspended: number;
    admins: number;
}

interface Props {
    users: ManagedUser[];
    counts: Counts;
    active_status: 'all' | 'pending' | 'approved' | 'suspended';
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Panel general', href: '/dashboard' },
    { title: 'Usuarios', href: '/admin/users' },
];

function statusBadgeVariant(status: ManagedUser['account_status']): 'default' | 'secondary' | 'destructive' {
    if (status === 'approved') return 'default';
    if (status === 'suspended') return 'destructive';
    return 'secondary';
}

function formatDate(iso: string | null): string {
    if (!iso) return '—';

    return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(new Date(iso));
}

export default function AdminUsers({ users, counts, active_status }: Props) {
    const { errors: pageErrors } = usePage<SharedData & { errors?: Record<string, string> }>().props;

    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        email: '',
        password: '',
        system_role: 'user' as 'admin' | 'user',
        can_create_workspaces: false,
    });

    const createUser: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('admin.users.store'), {
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    };

    const updateUser = (userId: number, payload: Record<string, string | boolean>) => {
        router.patch(route('admin.users.update', userId), payload, {
            preserveScroll: true,
        });
    };

    const filterByStatus = (status: Props['active_status']) => {
        router.get(
            route('admin.users.index'),
            status === 'all' ? {} : { status },
            { preserveScroll: true, preserveState: true },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Administración de usuarios" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Administración de usuarios</h1>
                    <p className="text-muted-foreground text-sm">
                        Aprueba cuentas registradas, administra roles globales y controla quién puede crear espacios de trabajo.
                    </p>
                </div>

                {pageErrors?.user && (
                    <div className="border-destructive/40 bg-destructive/10 text-destructive rounded-lg border px-4 py-3 text-sm">
                        {pageErrors.user}
                    </div>
                )}

                {/* Resumen */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-muted-foreground text-sm font-medium">Pendientes</CardTitle>
                            <Clock className="text-primary h-4 w-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-display text-3xl font-bold">{counts.pending}</div>
                            <p className="text-muted-foreground mt-1 text-xs">Esperando aprobación</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-muted-foreground text-sm font-medium">Aprobados</CardTitle>
                            <CheckCircle2 className="text-primary h-4 w-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-display text-3xl font-bold">{counts.approved}</div>
                            <p className="text-muted-foreground mt-1 text-xs">Con acceso activo</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-muted-foreground text-sm font-medium">Suspendidos</CardTitle>
                            <UserX className="text-muted-foreground h-4 w-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-display text-3xl font-bold">{counts.suspended}</div>
                            <p className="text-muted-foreground mt-1 text-xs">Sin acceso a la plataforma</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-muted-foreground text-sm font-medium">Administradores</CardTitle>
                            <Shield className="text-primary h-4 w-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="font-display text-3xl font-bold">{counts.admins}</div>
                            <p className="text-muted-foreground mt-1 text-xs">Total de usuarios: {counts.all}</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Alta directa de usuario interno */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <UserPlus className="text-primary h-4 w-4" />
                            Crear usuario interno (aprobado automáticamente)
                        </CardTitle>
                        <CardDescription>Da de alta a un integrante del equipo sin esperar solicitud en el registro.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={createUser} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            <div className="grid gap-1.5">
                                <Label htmlFor="new-user-name">Nombre</Label>
                                <Input
                                    id="new-user-name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Nombre completo"
                                    required
                                />
                                <InputError message={errors.name} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="new-user-email">Correo electrónico</Label>
                                <Input
                                    id="new-user-email"
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="persona@scalegrid.tech"
                                    required
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="new-user-password">Contraseña temporal</Label>
                                <Input
                                    id="new-user-password"
                                    type="password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder="Mínimo 8 caracteres"
                                    required
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label>Rol global</Label>
                                <Select
                                    value={data.system_role}
                                    onValueChange={(value: 'admin' | 'user') => {
                                        setData('system_role', value);
                                        if (value === 'admin') {
                                            setData('can_create_workspaces', true);
                                        }
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="user">Usuario</SelectItem>
                                        <SelectItem value="admin">Administrador</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.system_role} />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-4 md:col-span-2 lg:col-span-4">
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="new-user-create-ws"
                                        checked={data.system_role === 'admin' || data.can_create_workspaces}
                                        disabled={data.system_role === 'admin'}
                                        onCheckedChange={(checked) => setData('can_create_workspaces', checked === true)}
                                    />
                                    <Label htmlFor="new-user-create-ws" className="text-sm font-normal">
                                        Permitir crear sus propios espacios de trabajo
                                    </Label>
                                </div>

                                <Button type="submit" disabled={processing}>
                                    <UserPlus className="mr-2 h-4 w-4" />
                                    Crear usuario
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* Listado de usuarios */}
                <Card>
                    <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Users className="text-primary h-4 w-4" />
                                Cuentas registradas
                            </CardTitle>
                            <CardDescription>Gestiona el estado de acceso y los permisos de cada usuario.</CardDescription>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {(
                                [
                                    { key: 'all', label: `Todos (${counts.all})` },
                                    { key: 'pending', label: `Pendientes (${counts.pending})` },
                                    { key: 'approved', label: `Aprobados (${counts.approved})` },
                                    { key: 'suspended', label: `Suspendidos (${counts.suspended})` },
                                ] as const
                            ).map((tab) => (
                                <Button
                                    key={tab.key}
                                    size="sm"
                                    variant={active_status === tab.key ? 'default' : 'outline'}
                                    onClick={() => filterByStatus(tab.key)}
                                >
                                    {tab.label}
                                </Button>
                            ))}
                        </div>
                    </CardHeader>
                    <CardContent>
                        {users.length === 0 ? (
                            <p className="text-muted-foreground py-8 text-center text-sm">
                                No hay usuarios en esta categoría.
                            </p>
                        ) : (
                            <div className="divide-border divide-y">
                                {users.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex flex-col justify-between gap-4 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-center"
                                    >
                                        <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-medium">{item.name}</span>
                                                <Badge variant={statusBadgeVariant(item.account_status)}>
                                                    {item.account_status_label}
                                                </Badge>
                                                {item.system_role === 'admin' && (
                                                    <Badge variant="outline" className="gap-1">
                                                        <ShieldCheck className="h-3 w-3" />
                                                        Administrador
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                                                <span>{item.email}</span>
                                                <span>·</span>
                                                <span>{item.workspaces_count} espacios</span>
                                                <span>·</span>
                                                <span>Registro: {formatDate(item.created_at)}</span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <Select
                                                value={item.system_role}
                                                onValueChange={(value) => updateUser(item.id, { system_role: value })}
                                            >
                                                <SelectTrigger className="h-8 w-[145px] text-xs" aria-label="Rol global">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="user">Usuario</SelectItem>
                                                    <SelectItem value="admin">Administrador</SelectItem>
                                                </SelectContent>
                                            </Select>

                                            <Button
                                                size="sm"
                                                variant={item.can_create_workspaces || item.system_role === 'admin' ? 'secondary' : 'outline'}
                                                disabled={item.system_role === 'admin'}
                                                onClick={() =>
                                                    updateUser(item.id, { can_create_workspaces: !item.can_create_workspaces })
                                                }
                                                title="Controla si puede crear espacios de trabajo propios"
                                            >
                                                {item.can_create_workspaces || item.system_role === 'admin'
                                                    ? 'Crea espacios: Sí'
                                                    : 'Crea espacios: No'}
                                            </Button>

                                            {item.account_status !== 'approved' ? (
                                                <Button
                                                    size="sm"
                                                    onClick={() => updateUser(item.id, { account_status: 'approved' })}
                                                >
                                                    <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                                                    Aprobar
                                                </Button>
                                            ) : (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => updateUser(item.id, { account_status: 'suspended' })}
                                                >
                                                    <UserX className="mr-1.5 h-3.5 w-3.5" />
                                                    Suspender
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
