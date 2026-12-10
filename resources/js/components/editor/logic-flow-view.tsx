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
        if (block.type === 'page_break' || block.type === 'content_markdown') continue;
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
                        <div className="font-mono text-[10px] opacity-65">
                            {item.varCodes.length > 0 ? item.varCodes.join(', ') : item.type}
                        </div>
                        <div className="line-clamp-2 text-xs font-medium">{item.label}</div>
                    </div>
                ),
            },
            style: {
                width: 220,
                borderRadius: 10,
                border: item.type === 'group' ? '2px dashed #64748b' : '1px solid #cbd5e1',
                background: '#ffffff',
                padding: 8,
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
        <div className="h-full w-full">
            <ReactFlow nodes={nodes} edges={edges} fitView>
                <Background />
                <Controls />
            </ReactFlow>
        </div>
    );
}
