import { type LogicRule, type SchemaBlock } from '@/types/schema';
import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useMemo } from 'react';

interface LogicFlowViewProps {
    blocks: SchemaBlock[];
    logic: LogicRule[];
}

function flattenQuestionNodes(blocks: SchemaBlock[]): { block_id: string; label: string; varCodes: string[]; type: string }[] {
    const out: { block_id: string; label: string; varCodes: string[]; type: string }[] = [];
    for (const block of blocks) {
        if (block.type === 'page_break' || block.type === 'content_markdown' || block.type === 'content_callout') continue;
        if (block.type === 'group') {
            out.push({ block_id: block.block_id, label: `[Grupo] ${block.title}`, varCodes: [], type: 'group' });
            out.push(...flattenQuestionNodes(block.children));
        } else if (block.type === 'question_matrix') {
            out.push({
                block_id: block.block_id,
                label: block.label,
                varCodes: block.rows.map((r) => r.variable_code),
                type: 'matrix',
            });
        } else {
            out.push({
                block_id: block.block_id,
                label: block.label,
                varCodes: [block.variable_code],
                type: block.type,
            });
        }
    }
    return out;
}

export default function LogicFlowView({ blocks, logic }: LogicFlowViewProps) {
    const { nodes, edges } = useMemo(() => {
        const flat = flattenQuestionNodes(blocks);
        const blockByVar = new Map<string, string>();
        for (const item of flat) {
            for (const code of item.varCodes) {
                blockByVar.set(code, item.block_id);
            }
        }

        const rfNodes: Node[] = flat.map((item, idx) => ({
            id: item.block_id,
            position: { x: (idx % 3) * 280 + 40, y: Math.floor(idx / 3) * 140 + 40 },
            data: {
                label: (
                    <div className="text-left">
                        <div className="text-muted-foreground font-mono text-[10px]">
                            {item.varCodes.length > 0 ? item.varCodes.join(', ') : item.type}
                        </div>
                        <div className="text-card-foreground line-clamp-2 text-xs font-medium">{item.label}</div>
                    </div>
                ),
            },
            style: {
                width: 220,
                borderRadius: 10,
                border: item.type === 'group' ? '2px dashed var(--primary)' : '1px solid var(--border)',
                background: 'var(--card)',
                color: 'var(--card-foreground)',
                padding: 10,
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            },
        }));

        const rfEdges: Edge[] = [];
        for (const rule of logic) {
            const color = rule.action === 'show' ? '#16a34a' : '#dc2626';
            for (const cond of rule.conditions) {
                const sourceId = blockByVar.get(cond.variable_code);
                if (!sourceId || !rule.target_block_id) continue;
                rfEdges.push({
                    id: `${rule.id}-${sourceId}-${cond.variable_code}`,
                    source: sourceId,
                    target: rule.target_block_id,
                    label: `${rule.action.toUpperCase()}: ${cond.variable_code} ${cond.operator} ${cond.value ?? ''}`,
                    animated: true,
                    style: { stroke: color, strokeWidth: 2 },
                    markerEnd: { type: MarkerType.ArrowClosed, color },
                });
            }
        }

        return { nodes: rfNodes, edges: rfEdges };
    }, [blocks, logic]);

    return (
        <div className="bg-background h-full w-full">
            <ReactFlow nodes={nodes} edges={edges} fitView>
                <Background color="var(--border)" gap={20} size={1.5} />
                <Controls className="[&>button]:!border-border [&>button]:!bg-card [&>button]:!text-card-foreground [&>button:hover]:!bg-accent" />
            </ReactFlow>
        </div>
    );
}
