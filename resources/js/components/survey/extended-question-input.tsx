import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type BaseQuestionBlock, type ContentCalloutBlock } from '@/types/schema';
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Info, Star } from 'lucide-react';
import { SignaturePad } from './signature-pad';

export function CalloutCard({ block }: { block: ContentCalloutBlock }) {
    const styles: Record<ContentCalloutBlock['tone'], { wrap: string; Icon: typeof Info }> = {
        info: {
            wrap: 'border-primary/30 bg-accent/60 text-foreground',
            Icon: Info,
        },
        warning: {
            wrap: 'border-amber-500/40 bg-amber-500/10 text-foreground',
            Icon: AlertTriangle,
        },
        success: {
            wrap: 'border-emerald-500/40 bg-emerald-500/10 text-foreground',
            Icon: CheckCircle2,
        },
    };
    const { wrap, Icon } = styles[block.tone] ?? styles.info;

    return (
        <div className={`flex items-start gap-3 rounded-lg border p-4 ${wrap}`}>
            <Icon className="text-primary mt-0.5 h-5 w-5 shrink-0" />
            <div className="space-y-1">
                {block.title && <p className="text-sm font-semibold">{block.title}</p>}
                {block.content && <p className="text-muted-foreground text-sm whitespace-pre-line">{block.content}</p>}
            </div>
        </div>
    );
}

interface ExtendedQuestionInputProps {
    block: BaseQuestionBlock;
    value: unknown;
    onChange: (value: unknown) => void;
    readOnly?: boolean;
}

export function ExtendedQuestionInput({ block, value, onChange, readOnly = false }: ExtendedQuestionInputProps) {
    if (block.type === 'question_consent') {
        const checked = value === true || value === 'true' || value === 1;
        return (
            <label className="bg-muted/40 border-border flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
                <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={checked}
                    disabled={readOnly}
                    onChange={(e) => onChange(e.target.checked)}
                />
                <span>{block.consent_text || 'He leído y acepto los términos y el aviso de privacidad.'}</span>
            </label>
        );
    }

    if (block.type === 'question_dropdown') {
        return (
            <select
                value={value === undefined || value === null ? '' : String(value)}
                disabled={readOnly}
                onChange={(e) => {
                    if (e.target.value === '') {
                        onChange(null);
                        return;
                    }
                    const found = (block.options ?? []).find((o) => String(o.numeric_value) === e.target.value);
                    onChange(found ? found.numeric_value : e.target.value);
                }}
                className="border-input bg-background h-10 w-full rounded-md border px-3 text-sm"
            >
                <option value="">Selecciona una opción...</option>
                {(block.options ?? []).map((opt) => (
                    <option key={opt.id} value={String(opt.numeric_value)}>
                        {opt.label}
                    </option>
                ))}
            </select>
        );
    }

    if (block.type === 'question_date') {
        return (
            <Input
                type={block.include_time ? 'datetime-local' : 'date'}
                min={block.min_date ?? undefined}
                max={block.max_date ?? undefined}
                disabled={readOnly}
                value={String(value ?? '')}
                onChange={(e) => onChange(e.target.value)}
            />
        );
    }

    if (block.type === 'question_email') {
        return (
            <Input
                type="email"
                inputMode="email"
                disabled={readOnly}
                value={String(value ?? '')}
                onChange={(e) => onChange(e.target.value)}
                placeholder="correo@ejemplo.com"
            />
        );
    }

    if (block.type === 'question_phone') {
        return (
            <Input
                type="tel"
                inputMode="tel"
                disabled={readOnly}
                value={String(value ?? '')}
                onChange={(e) => onChange(e.target.value)}
                placeholder="+52 55 1234 5678"
            />
        );
    }

    if (block.type === 'question_url') {
        return (
            <Input
                type="url"
                inputMode="url"
                disabled={readOnly}
                value={String(value ?? '')}
                onChange={(e) => onChange(e.target.value)}
                placeholder="https://ejemplo.com"
            />
        );
    }

    if (block.type === 'question_boolean') {
        const isYes = value === true || value === 1 || value === '1' || value === 'true';
        const isNo = value === false || value === 0 || value === '0' || value === 'false';
        return (
            <div className="flex gap-3">
                <Button
                    type="button"
                    variant={isYes ? 'default' : 'outline'}
                    disabled={readOnly}
                    onClick={() => onChange(true)}
                    className="min-w-24"
                >
                    {block.yes_label || 'Sí'}
                </Button>
                <Button
                    type="button"
                    variant={isNo ? 'default' : 'outline'}
                    disabled={readOnly}
                    onClick={() => onChange(false)}
                    className="min-w-24"
                >
                    {block.no_label || 'No'}
                </Button>
            </div>
        );
    }

    if (block.type === 'question_nps') {
        const selected = value !== undefined && value !== null && value !== '' ? Number(value) : null;
        return (
            <div className="space-y-2">
                <div className="grid grid-cols-11 gap-1">
                    {Array.from({ length: 11 }, (_, n) => (
                        <button
                            key={n}
                            type="button"
                            disabled={readOnly}
                            onClick={() => onChange(n)}
                            className={`rounded-md border py-2 font-mono text-xs font-medium transition-colors ${
                                selected === n
                                    ? 'bg-primary text-primary-foreground border-primary'
                                    : 'border-border hover:border-primary/60 bg-background'
                            }`}
                        >
                            {n}
                        </button>
                    ))}
                </div>
                <div className="text-muted-foreground flex justify-between text-xs">
                    <span>{block.min_label || 'Nada probable'}</span>
                    <span>{block.max_label || 'Muy probable'}</span>
                </div>
            </div>
        );
    }

    if (block.type === 'question_rating') {
        const maxStars = Math.min(10, Math.max(3, Number(block.max ?? 5)));
        const selected = value !== undefined && value !== null && value !== '' ? Number(value) : 0;
        return (
            <div className="flex flex-wrap items-center gap-1.5">
                {Array.from({ length: maxStars }, (_, idx) => {
                    const starVal = idx + 1;
                    const active = starVal <= selected;
                    return (
                        <button
                            key={starVal}
                            type="button"
                            disabled={readOnly}
                            onClick={() => onChange(starVal)}
                            aria-label={`${starVal} de ${maxStars}`}
                            className="p-1 transition-transform hover:scale-110"
                        >
                            <Star
                                className={`h-7 w-7 ${
                                    active ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'
                                }`}
                            />
                        </button>
                    );
                })}
                {selected > 0 && (
                    <span className="text-muted-foreground ml-2 font-mono text-xs">
                        {selected} / {maxStars}
                    </span>
                )}
            </div>
        );
    }

    if (block.type === 'question_slider') {
        const min = typeof block.min === 'number' ? block.min : 0;
        const max = typeof block.max === 'number' ? block.max : 100;
        const step = typeof block.step === 'number' && block.step > 0 ? block.step : 1;
        const numericVal = value !== undefined && value !== null && value !== '' ? Number(value) : min;

        return (
            <div className="space-y-2">
                <div className="flex items-center gap-3">
                    <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        disabled={readOnly}
                        value={numericVal}
                        onChange={(e) => onChange(Number(e.target.value))}
                        className="accent-primary w-full"
                    />
                    <span className="bg-muted min-w-12 rounded-md px-2 py-1 text-center font-mono text-xs font-semibold">
                        {numericVal}
                    </span>
                </div>
                <div className="text-muted-foreground flex justify-between text-xs">
                    <span>
                        {min} {block.min_label ? `· ${block.min_label}` : ''}
                    </span>
                    <span>
                        {max} {block.max_label ? `· ${block.max_label}` : ''}
                    </span>
                </div>
            </div>
        );
    }

    if (block.type === 'question_ranking') {
        const baseOptions = block.options ?? [];
        const currentOrder: string[] =
            Array.isArray(value) && value.length > 0
                ? value.map(String)
                : baseOptions.map((o) => o.label);

        const move = (index: number, delta: -1 | 1) => {
            const target = index + delta;
            if (target < 0 || target >= currentOrder.length) return;
            const next = [...currentOrder];
            [next[index], next[target]] = [next[target], next[index]];
            onChange(next);
        };

        return (
            <div className="space-y-2">
                <p className="text-muted-foreground text-xs">Usa las flechas para ordenar de mayor (1) a menor prioridad:</p>
                {currentOrder.map((itemLabel, idx) => (
                    <div
                        key={`${itemLabel}-${idx}`}
                        className="border-border bg-background flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
                    >
                        <div className="flex items-center gap-2.5">
                            <span className="bg-primary/15 text-primary flex size-6 items-center justify-center rounded-full font-mono text-xs font-semibold">
                                {idx + 1}
                            </span>
                            <span>{itemLabel}</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                disabled={readOnly || idx === 0}
                                onClick={() => move(idx, -1)}
                                aria-label="Subir"
                            >
                                <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                disabled={readOnly || idx === currentOrder.length - 1}
                                onClick={() => move(idx, 1)}
                                aria-label="Bajar"
                            >
                                <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    if (block.type === 'question_signature') {
        return <SignaturePad value={String(value ?? '')} onChange={(url) => onChange(url)} disabled={readOnly} />;
    }

    return null;
}
