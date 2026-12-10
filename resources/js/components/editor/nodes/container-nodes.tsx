import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { Layers, Scissors, Shuffle, Trash2 } from 'lucide-react';
import { useEditorSelection } from '../editor-context';

function PageBreakView({ node, updateAttributes, deleteNode }: NodeViewProps) {
    const label = (node.attrs.label as string) || 'Nueva página';

    return (
        <NodeViewWrapper className="my-5 flex items-center gap-3" contentEditable={false}>
            <div className="border-border flex-1 border-t border-dashed" />
            <div className="bg-muted/60 flex items-center gap-2 rounded-full border px-3 py-1">
                <Scissors className="text-muted-foreground h-3.5 w-3.5" />
                <Input
                    value={label}
                    onChange={(e) => updateAttributes({ label: e.target.value })}
                    className="h-5 w-36 border-none bg-transparent p-0 text-center text-xs shadow-none focus-visible:ring-0"
                />
                <button
                    type="button"
                    className="text-muted-foreground hover:text-destructive text-xs"
                    onClick={deleteNode}
                    title="Eliminar salto de página"
                >
                    ×
                </button>
            </div>
            <div className="border-border flex-1 border-t border-dashed" />
        </NodeViewWrapper>
    );
}

function GroupView({ node, updateAttributes, deleteNode }: NodeViewProps) {
    const { selectedBlockId, onSelectBlock } = useEditorSelection();
    const blockId = (node.attrs.block_id as string) || '';
    const isSelected = selectedBlockId === blockId;
    const title = (node.attrs.title as string) || 'Grupo de preguntas';
    const randomize = Boolean(node.attrs.randomize_children);

    return (
        <NodeViewWrapper
            className={`my-4 rounded-xl border-2 border-dashed p-4 ${
                isSelected ? 'border-primary bg-primary/5' : 'border-muted-foreground/30 bg-muted/20'
            }`}
        >
            <div
                className="mb-3 flex flex-wrap items-center justify-between gap-2"
                contentEditable={false}
                onClick={() => onSelectBlock(blockId)}
            >
                <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                        <Layers className="mr-1 h-3 w-3" />
                        Grupo
                    </Badge>
                    <Input
                        value={title}
                        onChange={(e) => updateAttributes({ title: e.target.value })}
                        className="h-7 w-56 border-none bg-transparent px-1 text-sm font-medium shadow-none focus-visible:ring-0"
                    />
                </div>
                <div className="flex items-center gap-1.5">
                    <Button
                        type="button"
                        size="sm"
                        variant={randomize ? 'default' : 'outline'}
                        className="h-7 text-xs"
                        onClick={() => updateAttributes({ randomize_children: !randomize })}
                    >
                        <Shuffle className="mr-1 h-3.5 w-3.5" />
                        {randomize ? 'Aleatorizado' : 'Orden fijo'}
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive h-7 w-7"
                        onClick={deleteNode}
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>

            <div className="pl-2">
                <NodeViewContent className="min-h-12" />
            </div>
        </NodeViewWrapper>
    );
}

export const PageBreakNode = Node.create({
    name: 'pageBreak',
    group: 'block',
    atom: true,
    draggable: true,

    addAttributes() {
        return {
            block_id: { default: null },
            label: { default: 'Nueva página' },
        };
    },

    parseHTML() {
        return [{ tag: 'div[data-type="pageBreak"]' }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'pageBreak' })];
    },

    addNodeView() {
        return ReactNodeViewRenderer(PageBreakView);
    },
});

export const QuestionGroupNode = Node.create({
    name: 'questionGroup',
    group: 'block',
    content: 'block+',
    defining: true,
    draggable: true,

    addAttributes() {
        return {
            block_id: { default: null },
            title: { default: 'Bloque aleatorizable' },
            randomize_children: { default: true },
        };
    },

    parseHTML() {
        return [{ tag: 'div[data-type="questionGroup"]' }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'questionGroup' }), 0];
    },

    addNodeView() {
        return ReactNodeViewRenderer(GroupView);
    },
});
