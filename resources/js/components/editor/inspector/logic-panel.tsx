import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type LogicOperator, type LogicRule, type VariableDef } from '@/types/schema';
import { Plus, Trash2 } from 'lucide-react';
import { generateUuid } from '../extensions/unique-block-id';

interface BlockOption {
    block_id: string;
    label: string;
}

interface LogicPanelProps {
    logic: LogicRule[];
    variables: VariableDef[];
    blocks: BlockOption[];
    onChange: (logic: LogicRule[]) => void;
}

const OPERATORS: { value: LogicOperator; label: string }[] = [
    { value: 'eq', label: 'igual a (=)' },
    { value: 'neq', label: 'distinto de (≠)' },
    { value: 'gt', label: 'mayor que (>)' },
    { value: 'gte', label: 'mayor o igual (≥)' },
    { value: 'lt', label: 'menor que (<)' },
    { value: 'lte', label: 'menor o igual (≤)' },
    { value: 'answered', label: 'respondida' },
    { value: 'empty', label: 'vacía' },
];

export function LogicPanel({ logic, variables, blocks, onChange }: LogicPanelProps) {
    const addRule = () => {
        const firstBlock = blocks[0]?.block_id ?? '';
        const firstVar = variables[0]?.variable_code ?? '';
        onChange([
            ...logic,
            {
                id: generateUuid(),
                target_block_id: firstBlock,
                action: 'show',
                match: 'all',
                conditions: [{ variable_code: firstVar, operator: 'eq', value: '' }],
            },
        ]);
    };

    const updateRule = (idx: number, patch: Partial<LogicRule>) => {
        onChange(logic.map((rule, i) => (i === idx ? { ...rule, ...patch } : rule)));
    };

    const removeRule = (idx: number) => {
        onChange(logic.filter((_, i) => i !== idx));
    };

    return (
        <div className="space-y-4 p-4 text-xs">
            <div className="flex items-center justify-between">
                <p className="text-muted-foreground">Reglas de visibilidad (AND / OR).</p>
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={addRule}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Regla
                </Button>
            </div>

            {logic.length === 0 ? (
                <p className="text-muted-foreground py-4 text-center">Sin reglas condicionales todavía.</p>
            ) : (
                logic.map((rule, idx) => (
                    <div key={rule.id} className="space-y-2 rounded-md border p-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <select
                                value={rule.action}
                                onChange={(e) => updateRule(idx, { action: e.target.value as 'show' | 'hide' })}
                                className="border-input bg-background h-7 rounded-md border px-2 text-xs"
                            >
                                <option value="show">Mostrar</option>
                                <option value="hide">Ocultar</option>
                            </select>
                            <select
                                value={rule.match}
                                onChange={(e) => updateRule(idx, { match: e.target.value as 'all' | 'any' })}
                                className="border-input bg-background h-7 rounded-md border px-2 text-xs"
                            >
                                <option value="all">Todas (AND)</option>
                                <option value="any">Cualquiera (OR)</option>
                            </select>
                            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeRule(idx)}>
                                <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                        </div>

                        <div className="grid gap-1">
                            <Label className="text-[11px]">Bloque destino</Label>
                            <select
                                value={rule.target_block_id}
                                onChange={(e) => updateRule(idx, { target_block_id: e.target.value })}
                                className="border-input bg-background h-7 rounded-md border px-2 text-xs"
                            >
                                <option value="">Seleccionar bloque...</option>
                                {blocks.map((b) => (
                                    <option key={b.block_id} value={b.block_id}>
                                        {b.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {rule.conditions.map((cond, cIdx) => (
                            <div key={cIdx} className="grid grid-cols-3 gap-1">
                                <select
                                    value={cond.variable_code}
                                    onChange={(e) => {
                                        const nextConds = rule.conditions.map((c, i) =>
                                            i === cIdx ? { ...c, variable_code: e.target.value } : c,
                                        );
                                        updateRule(idx, { conditions: nextConds });
                                    }}
                                    className="border-input bg-background h-7 rounded-md border px-1 font-mono text-[11px]"
                                >
                                    <option value="">Variable...</option>
                                    {variables.map((v) => (
                                        <option key={v.variable_code} value={v.variable_code}>
                                            {v.variable_code}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={cond.operator}
                                    onChange={(e) => {
                                        const nextConds = rule.conditions.map((c, i) =>
                                            i === cIdx ? { ...c, operator: e.target.value as LogicOperator } : c,
                                        );
                                        updateRule(idx, { conditions: nextConds });
                                    }}
                                    className="border-input bg-background h-7 rounded-md border px-1 text-[11px]"
                                >
                                    {OPERATORS.map((op) => (
                                        <option key={op.value} value={op.value}>
                                            {op.label}
                                        </option>
                                    ))}
                                </select>
                                <Input
                                    value={cond.value === null || cond.value === undefined ? '' : String(cond.value)}
                                    onChange={(e) => {
                                        const nextConds = rule.conditions.map((c, i) =>
                                            i === cIdx ? { ...c, value: e.target.value } : c,
                                        );
                                        updateRule(idx, { conditions: nextConds });
                                    }}
                                    disabled={cond.operator === 'answered' || cond.operator === 'empty'}
                                    placeholder="Valor"
                                    className="h-7 text-[11px]"
                                />
                            </div>
                        ))}
                    </div>
                ))
            )}
        </div>
    );
}
