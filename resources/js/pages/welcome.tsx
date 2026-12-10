import AppLogoIcon from '@/components/app-logo-icon';
import AppearanceToggleDropdown from '@/components/appearance-dropdown';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, BarChart3, Layers, Sparkles } from 'lucide-react';

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;

    return (
        <>
            <Head title="Inicio" />

            <div className="bg-background text-foreground flex min-h-screen flex-col">
                <header className="border-border border-b">
                    <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
                        <Link href={route('home')} className="flex items-center gap-2.5">
                            <div className="bg-accent border-border flex size-9 items-center justify-center rounded-md border">
                                <AppLogoIcon className="size-6" />
                            </div>
                            <div className="leading-tight">
                                <span className="font-display block text-sm font-semibold tracking-tight">ScaleGrid Encuestas</span>
                                <span className="text-muted-foreground block text-[11px]">ScaleGrid Tech</span>
                            </div>
                        </Link>

                        <nav className="flex items-center gap-2">
                            <AppearanceToggleDropdown />
                            {auth.user ? (
                                <Button asChild size="sm">
                                    <Link href={route('dashboard')}>
                                        Ir al panel
                                        <ArrowRight className="ml-1.5 h-4 w-4" />
                                    </Link>
                                </Button>
                            ) : (
                                <>
                                    <Button asChild variant="ghost" size="sm">
                                        <Link href={route('login')}>Iniciar sesión</Link>
                                    </Button>
                                    <Button asChild size="sm">
                                        <Link href={route('register')}>Crear cuenta</Link>
                                    </Button>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-12 px-4 py-14 sm:px-6">
                    <section className="mx-auto max-w-2xl space-y-5 text-center">
                        <span className="bg-accent text-accent-foreground border-border inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs font-medium">
                            Plataforma de encuestas e investigación · ScaleGrid Tech
                        </span>
                        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                            Diseña, aplica y analiza instrumentos en un solo lugar
                        </h1>
                        <p className="text-muted-foreground text-base sm:text-lg">
                            Constructor por bloques con lógica condicional, versionado inmutable, diccionario de datos automático y
                            analítica en tiempo real para estudios y operación interna.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            {auth.user ? (
                                <Button asChild size="lg">
                                    <Link href={route('dashboard')}>
                                        Ir al panel general
                                        <ArrowRight className="ml-2 h-4 w-4" />
                                    </Link>
                                </Button>
                            ) : (
                                <>
                                    <Button asChild size="lg">
                                        <Link href={route('login')}>
                                            Iniciar sesión
                                            <ArrowRight className="ml-2 h-4 w-4" />
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" size="lg">
                                        <Link href={route('register')}>Crear cuenta</Link>
                                    </Button>
                                </>
                            )}
                        </div>
                    </section>

                    <section className="grid gap-4 md:grid-cols-3">
                        <Card>
                            <CardHeader>
                                <Layers className="text-primary mb-2 h-5 w-5" />
                                <CardTitle className="text-base">Constructor por bloques</CardTitle>
                                <CardDescription>
                                    Edición fluida con comandos rápidos, matrices, escalas Likert, aleatorización y soporte multi-idioma.
                                </CardDescription>
                            </CardHeader>
                            <CardContent />
                        </Card>

                        <Card>
                            <CardHeader>
                                <Sparkles className="text-primary mb-2 h-5 w-5" />
                                <CardTitle className="text-base">Lógica, scoring e IA</CardTitle>
                                <CardDescription>
                                    Reglas condicionales, inversión de ítems, cálculo de dimensiones, repreguntas adaptativas y clustering.
                                </CardDescription>
                            </CardHeader>
                            <CardContent />
                        </Card>

                        <Card>
                            <CardHeader>
                                <BarChart3 className="text-primary mb-2 h-5 w-5" />
                                <CardTitle className="text-base">Analítica y exportación</CardTitle>
                                <CardDescription>
                                    Embudo de abandono, inspector de respuestas, exportación ZIP dual con codebook y webhooks firmados.
                                </CardDescription>
                            </CardHeader>
                            <CardContent />
                        </Card>
                    </section>
                </main>

                <footer className="border-border text-muted-foreground border-t py-6 text-center text-xs">
                    © {new Date().getFullYear()} ScaleGrid Tech · ScaleGrid Encuestas
                </footer>
            </div>
        </>
    );
}
