import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type MatrixColumn, type MatrixRow } from '@/types/schema';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { ArrowDownUp, Grid3X3, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useEditorSelection } from '../editor-context';
import { generateUuid } from '../extensions/unique-block-id';

function MatrixNodeView({ node, updateAttributes, deleteNode }: NodeViewProps) {
    const { selectedBlockId, onSelectBlock } = useEditorSelection();
    const blockId = (node.attrs.block_id as string) || '';
    const isSelected = selectedBlockId === blockId;

    const label = (node.attrs.label as string) || '';
    const columns = (node.attrs.columns as MatrixColumn[]) ?? [];
    const rows = (node.attrs.rows as MatrixRow[]) ?? [];

    const updateColumn = (idx: number, patch: Partial<MatrixColumn>) => {
        updateAttributes({
            columns: columns.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
        });
    };

    const addColumn = () => {
        const nextVal = columns.length > 0 ? Math.max(...columns.map((c) => c.numeric_value)) + 1 : 1;
        updateAttributes({
            columns: [...columns, { id: generateUuid(), label: `Nivel ${nextVal}`, numeric_value: nextVal }],
        });
    };

    const removeColumn = (idx: number) => {
        if (columns.length <= 2) return;
        updateAttributes({ columns: columns.filter((_, i) => i !== idx) });
    };

    const updateRow = (idx: number, patch: Partial<MatrixRow>) => {
        updateAttributes({
            rows: rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
        });
    };

    const addRow = () => {
        const idx = rows.length + 1;
        updateAttributes({
            rows: [
                ...rows,
                {
                    id: generateUuid(),
                    label: `Ítem ${idx}`,
                    variable_code: `MTX_${idx}`,
                    dimension_code: null,
                    is_reversed: false,
                    weight: 1,
                },
            ],
        });
    };

    const removeRow = (idx: number) => {
        if (rows.length <= 1) return;
        updateAttributes({ rows: rows.filter((_, i) => i !== idx) });
    };

    return (
        <NodeViewWrapper
            className={`my-3 rounded-lg border bg-card p-4 transition-all ${
                isSelected ? 'border-primary ring-primary/20 ring-2' : 'border-border hover:border-primary/40'
            }`}
            contentEditable={false}
            onClick={(e) => {
                e.stopPropagation();
                onSelectBlock(blockId);
            }}
        >
            <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                    <Badge variant="secondary" className="text-xs">
                        <Grid3X3 className="mr-1 h-3 w-3" />
                        Matriz psicométrica
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                        {rows.length} filas × {columns.length} columnas
                    </Badge>
                </div>
                <div className="flex items-center gap-1">
                    <Button
                        type="button"
                        variant={isSelected ? 'secondary' : 'ghost'}
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={(e) => {
                            e.stopPropagation();
                            onSelectBlock(blockId);
                        }}
                    >
                        <SlidersHorizontal className="mr-1 h-3.5 w-3.5" />
                        Inspector
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive h-7 w-7"
                        onClick={(e) => {
                            e.stopPropagation();
                            if (isSelected) onSelectBlock(null);
                            deleteNode();
                        }}
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>

            <Input
                value={label}
                onChange={(e) => updateAttributes({ label: e.target.value })}
                placeholder="Enunciado general de la matriz..."
                className="mb-3 border-none px-0 text-base font-medium shadow-none focus-visible:ring-0"
            />

            <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                    <thead>
                        <tr className="border-b">
                            <th className="min-w-44 py-2 pr-2 text-left font-medium">Ítem / Fila</th>
                            <th className="w-28 py-2 pr-2 text-left font-medium">Variable</th>
                            <th className="w-20 py-2 pr-2 text-center font-medium">Inv.</th>
                            {columns.map((col, cIdx) => (
                                <th key={col.id} className="min-w-24 px-1 py-2 text-center">
                                    <div className="flex flex-col items-center gap-1">
                                        <Input
                                            value={col.label}
                                            onChange={(e) => updateColumn(cIdx, { label: e.target.value })}
                                            className="h-7 text-center text-xs"
                                        />
                                        <div className="flex items-center gap-1">
                                            <Input
                                                type="number"
                                                value={col.numeric_value}
                                                onChange={(e) => updateColumn(cIdx, { numeric_value: Number(e.target.value) })}
                                                className="h-6 w-14 text-center font-mono text-[11px]"
                                                title="Valor numérico"
                                            />
                                            {columns.length > 2 && (
                                                <button
                                                    type="button"
                                                    className="text-muted-foreground hover:text-destructive"
                                                    onClick={() => removeColumn(cIdx)}
                                                    title="Quitar columna"
                                                >
                                                    ×
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </th>
                            ))}
                            <th className="w-8" />
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, rIdx) => (
                            <tr key={row.id} className="border-b last:border-b-0">
                                <td className="py-1.5 pr-2">
                                    <Input
                                        value={row.label}
                                        onChange={(e) => updateRow(rIdx, { label: e.target.value })}
                                        className="h-8 text-xs"
                                        placeholder={`Ítem ${rIdx + 1}`}
                                    />
                                </td>
                                <td className="py-1.5 pr-2">
                                    <Input
                                        value={row.variable_code}
                                        onChange={(e) => updateRow(rIdx, { variable_code: e.target.value.toUpperCase() })}
                                        className="h-8 font-mono text-xs"
                                        placeholder="ITEM_01"
                                    />
                                </td>
                                <td className="py-1.5 pr-2 text-center">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={row.is_reversed ? 'default' : 'outline'}
                                        className="h-7 px-2 text-[11px]"
                                        onClick={() => updateRow(rIdx, { is_reversed: !row.is_reversed })}
                                        title="Ítem invertido"
                                    >
                                        <ArrowDownUp className="h-3 w-3" />
                                    </Button>
                                </td>
                                {columns.map((col) => (
                                    <td key={col.id} className="px-1 py-1.5 text-center">
                                        <span className="text-muted-foreground">○</span>
                                    </td>
                                ))}
                                <td className="py-1.5 text-right">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        onClick={() => removeRow(rIdx)}
                                        disabled={rows.length <= 1}
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={addRow}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Añadir fila
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={addColumn}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Añadir columna
                </Button>
            </div>
        </NodeViewWrapper>
    );
}

export const QuestionMatrixNode = Node.create({
    name: 'questionMatrix',
    group: 'block',
    atom: true,
    draggable: true,

    addAttributes() {
        return {
            block_id: { default: null },
            label: { default: 'Evalúa las siguientes afirmaciones' },
            help_text: { default: '' },
            required: { default: false },
            clear_value_on_hide: { default: true },
            columns: {
                default: () => [
                    { id: generateUuid(), label: 'Nunca', numeric_value: 1 },
                    { id: generateUuid(), label: 'A veces', numeric_value: 2 },
                    { id: generateUuid(), label: 'Frecuentemente', numeric_value: 3 },
                    { id: generateUuid(), label: 'Siempre', numeric_value: 4 },
                ],
            },
            rows: {
                default: () => [
                    { id: generateUuid(), label: 'Ítem 1', variable_code: 'MTX_1', dimension_code: null, is_reversed: false, weight: 1 },
                    { id: generateUuid(), label: 'Ítem 2', variable_code: 'MTX_2', dimension_code: null, is_reversed: false, weight: 1 },
                    { id: generateUuid(), label: 'Ítem 3', variable_code: 'MTX_3', dimension_code: null, is_reversed: false, weight: 1 },
                ],
            },
        };
    },

    parseHTML() {
        return [{ tag: 'div[data-type="questionMatrix"]' }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'questionMatrix' })];
    },

    addNodeView() {
        return ReactNodeViewRenderer(MatrixNodeView);
    },
});
