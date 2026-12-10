import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type Dimension } from '@/types/schema';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface DimensionsPanelProps {
    dimensions: Dimension[];
    onChange: (dimensions: Dimension[]) => void;
}

export function DimensionsPanel({ dimensions, onChange }: DimensionsPanelProps) {
    const [code, setCode] = useState('');
    const [name, setName] = useState('');
    const [aggregation, setAggregation] = useState<'mean' | 'sum'>('mean');

    const addDimension = () => {
        const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
        if (!cleanCode || !name.trim()) return;
        if (dimensions.some((d) => d.code === cleanCode)) return;

        onChange([
            ...dimensions,
            {
                code: cleanCode,
                name: name.trim(),
                description: '',
                aggregation,
            },
        ]);
        setCode('');
        setName('');
    };

    const removeDimension = (dimCode: string) => {
        onChange(dimensions.filter((d) => d.code !== dimCode));
    };

    return (
        <div className="space-y-4 p-4 text-xs">
            <p className="text-muted-foreground">
                Agrupa ítems en constructos psicométricos para calcular puntajes agregados automáticamente.
            </p>

            <div className="space-y-2 rounded-md border p-3">
                <div className="grid gap-1">
                    <Label className="text-xs">Código</Label>
                    <Input
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="DIM_BURNOUT"
                        className="h-8 font-mono text-xs"
                    />
                </div>
                <div className="grid gap-1">
                    <Label className="text-xs">Nombre</Label>
                    <Input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Agotamiento Emocional"
                        className="h-8 text-xs"
                    />
                </div>
                <div className="grid gap-1">
                    <Label className="text-xs">Agregación</Label>
                    <select
                        value={aggregation}
                        onChange={(e) => setAggregation(e.target.value as 'mean' | 'sum')}
                        className="border-input bg-background h-8 rounded-md border px-2 text-xs"
                    >
                        <option value="mean">Promedio (mean)</option>
                        <option value="sum">Suma (sum)</option>
                    </select>
                </div>
                <Button type="button" size="sm" className="w-full" onClick={addDimension}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Añadir dimensión
                </Button>
            </div>

            <div className="space-y-2">
                {dimensions.length === 0 ? (
                    <p className="text-muted-foreground text-center">Sin dimensiones definidas.</p>
                ) : (
                    dimensions.map((dim) => (
                        <div key={dim.code} className="flex items-center justify-between rounded-md border p-2">
                            <div>
                                <p className="font-mono font-semibold">{dim.code}</p>
                                <p className="text-muted-foreground">
                                    {dim.name} ({dim.aggregation})
                                </p>
                            </div>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => removeDimension(dim.code)}
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
