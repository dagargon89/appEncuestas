import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type ChoiceOption } from '@/types/schema';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { ArrowDownUp, Paperclip, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useEditorSelection } from '../editor-context';
import { generateUuid } from '../extensions/unique-block-id';

const TYPE_LABELS: Record<string, string> = {
    questionShortText: 'Texto corto',
    questionLongText: 'Texto largo',
    questionNumber: 'Número',
    questionSingleChoice: 'Opción única',
    questionMultiChoice: 'Opción múltiple',
    questionLikert: 'Escala Likert',
    questionFile: 'Archivo adjunto',
};

export function QuestionNodeView({ node, updateAttributes, deleteNode }: NodeViewProps) {
    const { selectedBlockId, onSelectBlock } = useEditorSelection();
    const blockId = (node.attrs.block_id as string) || '';
    const isSelected = selectedBlockId === blockId;
    const nodeType = node.type.name;

    const label = (node.attrs.label as string) || '';
    const helpText = (node.attrs.help_text as string) || '';
    const required = Boolean(node.attrs.required);
    const variableCode = (node.attrs.variable_code as string) || '';
    const dimensionCode = (node.attrs.dimension_code as string | null) || null;
    const isReversed = Boolean(node.attrs.is_reversed);
    const options = (node.attrs.options as ChoiceOption[] | undefined) ?? [];

    const hasOptions = ['questionSingleChoice', 'questionMultiChoice', 'questionLikert'].includes(nodeType);

    const updateOption = (index: number, patch: Partial<ChoiceOption>) => {
        const next = options.map((opt, idx) => (idx === index ? { ...opt, ...patch } : opt));
        updateAttributes({ options: next });
    };

    const addOption = () => {
        const nextVal = options.length > 0 ? Math.max(...options.map((o) => o.numeric_value)) + 1 : 1;
        updateAttributes({
            options: [...options, { id: generateUuid(), label: `Opción ${options.length + 1}`, numeric_value: nextVal }],
        });
    };

    const removeOption = (index: number) => {
        if (options.length <= 1) return;
        updateAttributes({ options: options.filter((_, idx) => idx !== index) });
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
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="text-xs">
                        {TYPE_LABELS[nodeType] ?? nodeType}
                    </Badge>
                    {variableCode && (
                        <Badge variant="outline" className="font-mono text-xs">
                            {variableCode}
                        </Badge>
                    )}
                    {dimensionCode && (
                        <Badge variant="outline" className="border-blue-300 text-xs text-blue-700 dark:text-blue-300">
                            {dimensionCode}
                        </Badge>
                    )}
                    {isReversed && (
                        <Badge variant="outline" className="border-amber-300 text-xs text-amber-700 dark:text-amber-300">
                            <ArrowDownUp className="mr-1 h-3 w-3" />
                            Invertido
                        </Badge>
                    )}
                    {required && <span className="text-destructive text-xs font-semibold">* Obligatoria</span>}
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
                        title="Eliminar bloque"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>

            <div className="space-y-2">
                <Input
                    value={label}
                    onChange={(e) => updateAttributes({ label: e.target.value })}
                    placeholder="Escribe el enunciado de la pregunta..."
                    className="border-none px-0 text-base font-medium shadow-none focus-visible:ring-0"
                />
                <Input
                    value={helpText}
                    onChange={(e) => updateAttributes({ help_text: e.target.value })}
                    placeholder="Texto de ayuda opcional (soporta {{VARIABLE | respaldo}})"
                    className="text-muted-foreground h-7 border-none px-0 text-xs shadow-none focus-visible:ring-0"
                />
            </div>

            <div className="mt-3">
                {nodeType === 'questionShortText' && (
                    <div className="text-muted-foreground rounded-md border border-dashed px-3 py-2 text-xs">
                        Respuesta de texto corto...
                    </div>
                )}
                {nodeType === 'questionLongText' && (
                    <div className="text-muted-foreground rounded-md border border-dashed px-3 py-5 text-xs">
                        Respuesta de texto largo...
                    </div>
                )}
                {nodeType === 'questionNumber' && (
                    <div className="text-muted-foreground flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-xs">
                        <span>Entrada numérica</span>
                        {node.attrs.min !== null && node.attrs.min !== undefined && <span>(mín: {String(node.attrs.min)})</span>}
                        {node.attrs.max !== null && node.attrs.max !== undefined && <span>(máx: {String(node.attrs.max)})</span>}
                    </div>
                )}
                {nodeType === 'questionFile' && (
                    <div className="text-muted-foreground flex items-center gap-2 rounded-md border border-dashed px-3 py-3 text-xs">
                        <Paperclip className="h-4 w-4" />
                        <span>
                            Carga segura de archivo (máx. {Math.round(Number(node.attrs.max_size_kb ?? 5120) / 1024)} MB)
                        </span>
                    </div>
                )}

                {hasOptions && (
                    <div className="space-y-1.5">
                        {options.map((opt, idx) => (
                            <div key={opt.id} className="flex items-center gap-2">
                                <span className="text-muted-foreground w-5 text-center text-xs">
                                    {nodeType === 'questionMultiChoice' ? '☐' : '○'}
                                </span>
                                <Input
                                    value={opt.label}
                                    onChange={(e) => updateOption(idx, { label: e.target.value })}
                                    className="h-8 flex-1 text-sm"
                                    placeholder={`Opción ${idx + 1}`}
                                />
                                <Input
                                    type="number"
                                    value={opt.numeric_value}
                                    onChange={(e) => updateOption(idx, { numeric_value: Number(e.target.value) })}
                                    className="h-8 w-20 font-mono text-xs"
                                    title="Valor numérico codificado"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={() => removeOption(idx)}
                                    disabled={options.length <= 1}
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        ))}
                        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={addOption}>
                            <Plus className="mr-1 h-3.5 w-3.5" />
                            Añadir opción
                        </Button>
                    </div>
                )}
            </div>
        </NodeViewWrapper>
    );
}
