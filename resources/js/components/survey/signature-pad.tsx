import { Button } from '@/components/ui/button';
import { Eraser } from 'lucide-react';
import { type PointerEvent, useEffect, useRef, useState } from 'react';

interface SignaturePadProps {
    value: string;
    onChange: (dataUrl: string) => void;
    disabled?: boolean;
}

export function SignaturePad({ value, onChange, disabled = false }: SignaturePadProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const drawingRef = useRef(false);
    const [hasStroke, setHasStroke] = useState(Boolean(value));

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !value) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const img = new Image();
        img.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        };
        img.src = value;
    }, [value]);

    const getPoint = (e: PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current!;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
        };
    };

    const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
        if (disabled) return;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        canvas.setPointerCapture(e.pointerId);
        drawingRef.current = true;
        const { x, y } = getPoint(e);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#006847';
    };

    const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
        if (!drawingRef.current || disabled) return;
        const ctx = canvasRef.current?.getContext('2d');
        if (!ctx) return;

        const { x, y } = getPoint(e);
        ctx.lineTo(x, y);
        ctx.stroke();
        setHasStroke(true);
    };

    const handlePointerUp = () => {
        if (!drawingRef.current) return;
        drawingRef.current = false;
        const canvas = canvasRef.current;
        if (canvas) {
            onChange(canvas.toDataURL('image/png'));
        }
    };

    const clear = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasStroke(false);
        onChange('');
    };

    return (
        <div className="space-y-2">
            <div className="border-input bg-background overflow-hidden rounded-lg border">
                <canvas
                    ref={canvasRef}
                    width={600}
                    height={160}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    className="h-36 w-full touch-none bg-white dark:bg-slate-950"
                />
            </div>
            <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                    {hasStroke ? 'Firma capturada' : 'Dibuja tu firma dentro del recuadro'}
                </span>
                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={clear} disabled={!hasStroke || disabled}>
                    <Eraser className="mr-1 h-3.5 w-3.5" />
                    Limpiar firma
                </Button>
            </div>
        </div>
    );
}
