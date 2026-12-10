import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Palette, RotateCcw } from 'lucide-react';

export interface ThemeConfig {
    accent_color?: string;
    background_color?: string;
    surface_color?: string;
    border_radius?: string;
    font_family?: 'sans' | 'serif' | 'mono';
}

interface ThemePanelProps {
    theme: ThemeConfig;
    workspaceDefaultTheme: ThemeConfig;
    onChange: (theme: ThemeConfig) => void;
}

const ACCENT_PRESETS = ['#18181b', '#0f766e', '#1d4ed8', '#7c3aed', '#be123c', '#b45309'];

export function ThemePanel({ theme, workspaceDefaultTheme, onChange }: ThemePanelProps) {
    const update = (patch: Partial<ThemeConfig>) => {
        onChange({ ...theme, ...patch });
    };

    const currentAccent = theme.accent_color || '#18181b';
    const currentBg = theme.background_color || '#fafafa';
    const currentSurface = theme.surface_color || '#ffffff';
    const currentRadius = theme.border_radius || '0.75rem';
    const currentFont = theme.font_family || 'sans';

    return (
        <div className="space-y-4 p-4 text-xs">
            <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 font-semibold">
                    <Palette className="h-3.5 w-3.5" />
                    Design Tokens (RF-14)
                </p>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => onChange({ ...workspaceDefaultTheme })}
                >
                    <RotateCcw className="mr-1 h-3 w-3" />
                    Tema workspace
                </Button>
            </div>

            <div className="space-y-1.5">
                <Label className="text-xs">Color de acento</Label>
                <div className="flex flex-wrap items-center gap-1.5">
                    {ACCENT_PRESETS.map((hex) => (
                        <button
                            key={hex}
                            type="button"
                            onClick={() => update({ accent_color: hex })}
                            className={`h-6 w-6 rounded-full border-2 ${
                                currentAccent === hex ? 'border-foreground scale-110' : 'border-transparent'
                            }`}
                            style={{ backgroundColor: hex }}
                            title={hex}
                        />
                    ))}
                    <Input
                        type="color"
                        value={currentAccent}
                        onChange={(e) => update({ accent_color: e.target.value })}
                        className="h-7 w-10 cursor-pointer p-0.5"
                    />
                </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1">
                    <Label className="text-xs">Fondo</Label>
                    <div className="flex items-center gap-1.5">
                        <Input
                            type="color"
                            value={currentBg}
                            onChange={(e) => update({ background_color: e.target.value })}
                            className="h-7 w-9 cursor-pointer p-0.5"
                        />
                        <Input
                            value={currentBg}
                            onChange={(e) => update({ background_color: e.target.value })}
                            className="h-7 font-mono text-[11px]"
                        />
                    </div>
                </div>
                <div className="grid gap-1">
                    <Label className="text-xs">Tarjetas</Label>
                    <div className="flex items-center gap-1.5">
                        <Input
                            type="color"
                            value={currentSurface}
                            onChange={(e) => update({ surface_color: e.target.value })}
                            className="h-7 w-9 cursor-pointer p-0.5"
                        />
                        <Input
                            value={currentSurface}
                            onChange={(e) => update({ surface_color: e.target.value })}
                            className="h-7 font-mono text-[11px]"
                        />
                    </div>
                </div>
            </div>

            <div className="grid gap-1.5">
                <Label className="text-xs">Radio de bordes</Label>
                <select
                    value={currentRadius}
                    onChange={(e) => update({ border_radius: e.target.value })}
                    className="border-input bg-background h-8 rounded-md border px-2 text-xs"
                >
                    <option value="0px">Recto (0 px)</option>
                    <option value="0.375rem">Suave (6 px)</option>
                    <option value="0.75rem">Redondeado (12 px)</option>
                    <option value="1.25rem">Amplio (20 px)</option>
                </select>
            </div>

            <div className="grid gap-1.5">
                <Label className="text-xs">Tipografía</Label>
                <select
                    value={currentFont}
                    onChange={(e) => update({ font_family: e.target.value as 'sans' | 'serif' | 'mono' })}
                    className="border-input bg-background h-8 rounded-md border px-2 text-xs"
                >
                    <option value="sans">Sans-serif (Moderna)</option>
                    <option value="serif">Serif (Editorial / Académica)</option>
                    <option value="mono">Monospace (Técnica)</option>
                </select>
            </div>

            <div
                className="rounded-lg border p-3"
                style={{ backgroundColor: currentBg, fontFamily: currentFont === 'serif' ? 'Georgia, serif' : currentFont === 'mono' ? 'monospace' : 'inherit' }}
            >
                <div className="border p-2.5" style={{ backgroundColor: currentSurface, borderRadius: currentRadius }}>
                    <p className="mb-2 text-xs font-semibold text-neutral-900">Vista previa del tema</p>
                    <span
                        className="inline-block px-2.5 py-1 text-[11px] font-medium text-white"
                        style={{ backgroundColor: currentAccent, borderRadius: currentRadius }}
                    >
                        Botón principal
                    </span>
                </div>
            </div>
        </div>
    );
}
