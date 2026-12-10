import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type Dimension, type MatrixRow } from '@/types/schema';
import { type Editor } from '@tiptap/react';

interface ExpertPanelProps {
    editor: Editor | null;
    selectedBlockId: string | null;
    dimensions: Dimension[];
}

function findNodeByBlockId(editor: Editor, blockId: string): { pos: number; type: string; attrs: Record<string, unknown> } | null {
    let found: { pos: number; type: string; attrs: Record<string, unknown> } | null = null;
    editor.state.doc.descendants((node, pos) => {
        if (found) return false;
        if (node.attrs && node.attrs.block_id === blockId) {
            found = { pos, type: node.type.name, attrs: { ...node.attrs } };
            return false;
        }
        return true;
    });
    return found;
}

export function ExpertPanel({ editor, selectedBlockId, dimensions }: ExpertPanelProps) {
    if (!editor || !selectedBlockId) {
        return (
            <div className="text-muted-foreground p-4 text-xs">
                Haz clic en cualquier bloque de pregunta, matriz o grupo en el lienzo para configurar sus propiedades estadísticas.
            </div>
        );
    }

    const found = findNodeByBlockId(editor, selectedBlockId);
    if (!found) {
        return <div className="text-muted-foreground p-4 text-xs">Selecciona un bloque válido en el editor.</div>;
    }

    const updateAttrs = (patch: Record<string, unknown>) => {
        const nextAttrs = { ...found.attrs, ...patch };
        editor.view.dispatch(editor.state.tr.setNodeMarkup(found.pos, undefined, nextAttrs));
    };

    if (found.type === 'contentCallout') {
        return (
            <div className="space-y-4 p-4 text-xs">
                <div>
                    <p className="font-semibold">Bloque de aviso / instrucción</p>
                    <p className="text-muted-foreground font-mono text-[11px]">{selectedBlockId}</p>
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="callout-tone" className="text-xs">
                        Estilo visual
                    </Label>
                    <select
                        id="callout-tone"
                        value={String(found.attrs.tone ?? 'info')}
                        onChange={(e) => updateAttrs({ tone: e.target.value })}
                        className="border-input bg-background h-8 rounded-md border px-2 text-xs"
                    >
                        <option value="info">Informativo</option>
                        <option value="warning">Advertencia</option>
                        <option value="success">Confirmación / Éxito</option>
                    </select>
                </div>
            </div>
        );
    }

    if (found.type === 'questionGroup') {
        return (
            <div className="space-y-4 p-4 text-xs">
                <div>
                    <p className="font-semibold">Grupo contenedor</p>
                    <p className="text-muted-foreground font-mono text-[11px]">{selectedBlockId}</p>
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="grp-title" className="text-xs">
                        Título del grupo
                    </Label>
                    <Input
                        id="grp-title"
                        value={String(found.attrs.title ?? '')}
                        onChange={(e) => updateAttrs({ title: e.target.value })}
                        className="h-8 text-xs"
                    />
                </div>
                <label className="flex items-center gap-2">
                    <Checkbox
                        checked={Boolean(found.attrs.randomize_children)}
                        onCheckedChange={(checked) => updateAttrs({ randomize_children: Boolean(checked) })}
                    />
                    <span>Aleatorizar orden de preguntas hijas</span>
                </label>
            </div>
        );
    }

    if (found.type === 'questionMatrix') {
        const rows = (found.attrs.rows as MatrixRow[] | undefined) ?? [];

        const updateRow = (idx: number, patch: Partial<MatrixRow>) => {
            const nextRows = rows.map((r, i) => (i === idx ? { ...r, ...patch } : r));
            updateAttrs({ rows: nextRows });
        };

        return (
            <div className="space-y-4 p-4 text-xs">
                <div>
                    <p className="font-semibold">Matriz psicométrica</p>
                    <p className="text-muted-foreground font-mono text-[11px]">{selectedBlockId}</p>
                </div>
                <label className="flex items-center gap-2">
                    <Checkbox
                        checked={Boolean(found.attrs.required)}
                        onCheckedChange={(checked) => updateAttrs({ required: Boolean(checked) })}
                    />
                    <span>Obligatoria</span>
                </label>
                <label className="flex items-center gap-2">
                    <Checkbox
                        checked={found.attrs.clear_value_on_hide !== false}
                        onCheckedChange={(checked) => updateAttrs({ clear_value_on_hide: Boolean(checked) })}
                    />
                    <span>Limpiar valor al ocultar (clear_value_on_hide)</span>
                </label>

                <div className="space-y-2 border-t pt-3">
                    <p className="font-medium">Propiedades por fila</p>
                    {rows.map((row, idx) => (
                        <div key={row.id} className="space-y-1.5 rounded-md border p-2">
                            <p className="truncate font-medium">{row.label}</p>
                            <div className="grid grid-cols-2 gap-1.5">
                                <Input
                                    value={row.variable_code}
                                    onChange={(e) => updateRow(idx, { variable_code: e.target.value.toUpperCase() })}
                                    className="h-7 font-mono text-[11px]"
                                    placeholder="VAR_CODE"
                                />
                                <select
                                    value={row.dimension_code ?? ''}
                                    onChange={(e) => updateRow(idx, { dimension_code: e.target.value || null })}
                                    className="border-input bg-background h-7 rounded-md border px-1.5 text-[11px]"
                                >
                                    <option value="">Sin dimensión</option>
                                    {dimensions.map((d) => (
                                        <option key={d.code} value={d.code}>
                                            {d.code}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <label className="flex items-center gap-1.5 text-[11px]">
                                <Checkbox
                                    checked={row.is_reversed}
                                    onCheckedChange={(checked) => updateRow(idx, { is_reversed: Boolean(checked) })}
                                />
                                <span>Ítem invertido (is_reversed)</span>
                            </label>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4 p-4 text-xs">
            <div>
                <p className="font-semibold">Propiedades estadísticas</p>
                <p className="text-muted-foreground font-mono text-[11px]">{selectedBlockId}</p>
            </div>

            <div className="grid gap-1.5">
                <Label htmlFor="exp-var-code" className="text-xs">
                    Código de variable (variable_code)
                </Label>
                <Input
                    id="exp-var-code"
                    value={String(found.attrs.variable_code ?? '')}
                    onChange={(e) => updateAttrs({ variable_code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })}
                    placeholder="Ej. BURNOUT_01"
                    className="h-8 font-mono text-xs"
                />
            </div>

            <div className="grid gap-1.5">
                <Label htmlFor="exp-dim" className="text-xs">
                    Dimensión / Constructo
                </Label>
                <select
                    id="exp-dim"
                    value={String(found.attrs.dimension_code ?? '')}
                    onChange={(e) => updateAttrs({ dimension_code: e.target.value || null })}
                    className="border-input bg-background h-8 rounded-md border px-2 text-xs"
                >
                    <option value="">Sin dimensión</option>
                    {dimensions.map((d) => (
                        <option key={d.code} value={d.code}>
                            {d.code} — {d.name}
                        </option>
                    ))}
                </select>
            </div>

            <div className="grid gap-1.5">
                <Label htmlFor="exp-weight" className="text-xs">
                    Ponderación (weight)
                </Label>
                <Input
                    id="exp-weight"
                    type="number"
                    step="0.1"
                    value={Number(found.attrs.weight ?? 1)}
                    onChange={(e) => updateAttrs({ weight: Number(e.target.value) || 1 })}
                    className="h-8 font-mono text-xs"
                />
            </div>

            <div className="space-y-2 border-t pt-3">
                <label className="flex items-center gap-2">
                    <Checkbox
                        checked={Boolean(found.attrs.required)}
                        onCheckedChange={(checked) => updateAttrs({ required: Boolean(checked) })}
                    />
                    <span>Respuesta obligatoria</span>
                </label>
                <label className="flex items-center gap-2">
                    <Checkbox
                        checked={Boolean(found.attrs.is_reversed)}
                        onCheckedChange={(checked) => updateAttrs({ is_reversed: Boolean(checked) })}
                    />
                    <span>Ítem invertido (is_reversed)</span>
                </label>
                <label className="flex items-center gap-2">
                    <Checkbox
                        checked={found.attrs.clear_value_on_hide !== false}
                        onCheckedChange={(checked) => updateAttrs({ clear_value_on_hide: Boolean(checked) })}
                    />
                    <span>Limpiar valor al ocultar</span>
                </label>
            </div>

            {found.type === 'questionNumber' && (
                <div className="grid grid-cols-2 gap-2 border-t pt-3">
                    <div className="grid gap-1">
                        <Label className="text-xs">Mínimo</Label>
                        <Input
                            type="number"
                            value={found.attrs.min === null || found.attrs.min === undefined ? '' : String(found.attrs.min)}
                            onChange={(e) => updateAttrs({ min: e.target.value === '' ? null : Number(e.target.value) })}
                            className="h-8 text-xs"
                        />
                    </div>
                    <div className="grid gap-1">
                        <Label className="text-xs">Máximo</Label>
                        <Input
                            type="number"
                            value={found.attrs.max === null || found.attrs.max === undefined ? '' : String(found.attrs.max)}
                            onChange={(e) => updateAttrs({ max: e.target.value === '' ? null : Number(e.target.value) })}
                            className="h-8 text-xs"
                        />
                    </div>
                </div>
            )}

            {found.type === 'questionFile' && (
                <div className="grid gap-1.5 border-t pt-3">
                    <Label className="text-xs">Tamaño máximo (KB)</Label>
                    <Input
                        type="number"
                        value={Number(found.attrs.max_size_kb ?? 5120)}
                        onChange={(e) => updateAttrs({ max_size_kb: Number(e.target.value) || 5120 })}
                        className="h-8 text-xs"
                    />
                </div>
            )}

            {found.type === 'questionConsent' && (
                <div className="grid gap-1.5 border-t pt-3">
                    <Label className="text-xs">Texto de aceptación legal</Label>
                    <Input
                        value={String(found.attrs.consent_text ?? '')}
                        onChange={(e) => updateAttrs({ consent_text: e.target.value })}
                        className="h-8 text-xs"
                    />
                </div>
            )}

            {found.type === 'questionDate' && (
                <div className="space-y-2 border-t pt-3">
                    <label className="flex items-center gap-2">
                        <Checkbox
                            checked={Boolean(found.attrs.include_time)}
                            onCheckedChange={(checked) => updateAttrs({ include_time: Boolean(checked) })}
                        />
                        <span>Incluir hora</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                        <div className="grid gap-1">
                            <Label className="text-xs">Fecha mínima</Label>
                            <Input
                                type="date"
                                value={String(found.attrs.min_date ?? '')}
                                onChange={(e) => updateAttrs({ min_date: e.target.value || null })}
                                className="h-8 text-xs"
                            />
                        </div>
                        <div className="grid gap-1">
                            <Label className="text-xs">Fecha máxima</Label>
                            <Input
                                type="date"
                                value={String(found.attrs.max_date ?? '')}
                                onChange={(e) => updateAttrs({ max_date: e.target.value || null })}
                                className="h-8 text-xs"
                            />
                        </div>
                    </div>
                </div>
            )}

            {found.type === 'questionBoolean' && (
                <div className="grid grid-cols-2 gap-2 border-t pt-3">
                    <div className="grid gap-1">
                        <Label className="text-xs">Etiqueta Sí</Label>
                        <Input
                            value={String(found.attrs.yes_label ?? 'Sí')}
                            onChange={(e) => updateAttrs({ yes_label: e.target.value })}
                            className="h-8 text-xs"
                        />
                    </div>
                    <div className="grid gap-1">
                        <Label className="text-xs">Etiqueta No</Label>
                        <Input
                            value={String(found.attrs.no_label ?? 'No')}
                            onChange={(e) => updateAttrs({ no_label: e.target.value })}
                            className="h-8 text-xs"
                        />
                    </div>
                </div>
            )}

            {found.type === 'questionRating' && (
                <div className="grid gap-1.5 border-t pt-3">
                    <Label className="text-xs">Cantidad de estrellas (3–10)</Label>
                    <Input
                        type="number"
                        min={3}
                        max={10}
                        value={Number(found.attrs.max ?? 5)}
                        onChange={(e) => updateAttrs({ max: Math.max(3, Math.min(10, Number(e.target.value) || 5)) })}
                        className="h-8 text-xs"
                    />
                </div>
            )}

            {(found.type === 'questionNps' || found.type === 'questionSlider') && (
                <div className="space-y-2 border-t pt-3">
                    {found.type === 'questionSlider' && (
                        <div className="grid grid-cols-3 gap-2">
                            <div className="grid gap-1">
                                <Label className="text-xs">Mínimo</Label>
                                <Input
                                    type="number"
                                    value={Number(found.attrs.min ?? 0)}
                                    onChange={(e) => updateAttrs({ min: Number(e.target.value) })}
                                    className="h-8 text-xs"
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">Máximo</Label>
                                <Input
                                    type="number"
                                    value={Number(found.attrs.max ?? 100)}
                                    onChange={(e) => updateAttrs({ max: Number(e.target.value) })}
                                    className="h-8 text-xs"
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label className="text-xs">Paso</Label>
                                <Input
                                    type="number"
                                    value={Number(found.attrs.step ?? 1)}
                                    onChange={(e) => updateAttrs({ step: Math.max(0.1, Number(e.target.value) || 1) })}
                                    className="h-8 text-xs"
                                />
                            </div>
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                        <div className="grid gap-1">
                            <Label className="text-xs">Etiqueta mínimo</Label>
                            <Input
                                value={String(found.attrs.min_label ?? '')}
                                onChange={(e) => updateAttrs({ min_label: e.target.value })}
                                className="h-8 text-xs"
                            />
                        </div>
                        <div className="grid gap-1">
                            <Label className="text-xs">Etiqueta máximo</Label>
                            <Input
                                value={String(found.attrs.max_label ?? '')}
                                onChange={(e) => updateAttrs({ max_label: e.target.value })}
                                className="h-8 text-xs"
                            />
                        </div>
                    </div>
                </div>
            )}

            {found.type === 'hiddenField' && (
                <div className="space-y-2 border-t pt-3">
                    <div className="grid gap-1">
                        <Label className="text-xs">Parámetro URL (?param=valor)</Label>
                        <Input
                            value={String(found.attrs.url_param ?? '')}
                            onChange={(e) => updateAttrs({ url_param: e.target.value.trim() })}
                            placeholder="Ej. utm_source"
                            className="h-8 font-mono text-xs"
                        />
                    </div>
                    <div className="grid gap-1">
                        <Label className="text-xs">Valor por defecto</Label>
                        <Input
                            value={String(found.attrs.default_value ?? '')}
                            onChange={(e) => updateAttrs({ default_value: e.target.value })}
                            placeholder="Opcional si no viene en la URL"
                            className="h-8 text-xs"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
