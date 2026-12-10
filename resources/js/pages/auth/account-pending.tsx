import { Button } from '@/components/ui/button';
import AuthLayout from '@/layouts/auth-layout';
import { Head, Link, router } from '@inertiajs/react';
import { Clock, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';

interface Props {
    status: 'pending' | 'suspended';
    status_label: string;
    email: string;
}

export default function AccountPending({ status, email }: Props) {
    const isSuspended = status === 'suspended';

    return (
        <AuthLayout
            title={isSuspended ? 'Cuenta suspendida' : 'Cuenta pendiente de aprobación'}
            description={
                isSuspended
                    ? 'Tu acceso a la plataforma ha sido suspendido por un administrador.'
                    : 'Tu registro fue recibido correctamente y está esperando la aprobación de un administrador.'
            }
        >
            <Head title={isSuspended ? 'Cuenta suspendida' : 'Cuenta pendiente'} />

            <div className="space-y-6 text-center">
                <div className="bg-muted/60 border-border mx-auto flex size-14 items-center justify-center rounded-full border">
                    {isSuspended ? (
                        <ShieldAlert className="text-destructive h-7 w-7" />
                    ) : (
                        <Clock className="text-primary h-7 w-7" />
                    )}
                </div>

                <div className="space-y-2 text-sm">
                    <p className="text-muted-foreground">
                        Sesión iniciada como <span className="text-foreground font-medium">{email}</span>.
                    </p>
                    {!isSuspended && (
                        <p className="text-muted-foreground text-xs">
                            En cuanto un administrador apruebe tu cuenta, podrás ingresar al panel general y a los espacios de trabajo asignados.
                        </p>
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    {!isSuspended && (
                        <Button type="button" onClick={() => router.reload()} className="w-full">
                            <RefreshCw className="mr-2 h-4 w-4" />
                            Verificar estado
                        </Button>
                    )}

                    <Button asChild variant="outline" className="w-full">
                        <Link href={route('logout')} method="post" as="button">
                            <LogOut className="mr-2 h-4 w-4" />
                            Cerrar sesión
                        </Link>
                    </Button>
                </div>
            </div>
        </AuthLayout>
    );
}
