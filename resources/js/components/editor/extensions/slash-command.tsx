import { Extension, type Editor, type Range } from '@tiptap/core';
import { ReactRenderer } from '@tiptap/react';
import Suggestion, { type SuggestionKeyDownProps, type SuggestionProps } from '@tiptap/suggestion';
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { generateUuid } from './unique-block-id';

export interface SlashCommandItem {
    id: string;
    title: string;
    description: string;
    keywords: string[];
    command: (props: { editor: Editor; range: Range }) => void;
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
    {
        id: 'heading',
        title: 'Encabezado de sección',
        description: 'Título Markdown H2 para organizar el instrumento',
        keywords: ['h2', 'titulo', 'heading', 'seccion'],
        command: ({ editor, range }) => {
            editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run();
        },
    },
    {
        id: 'questionShortText',
        title: 'Texto corto',
        description: 'Campo de respuesta breve (1 línea)',
        keywords: ['texto', 'short', 'input', 'nombre'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionShortText', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionLongText',
        title: 'Texto largo',
        description: 'Área de texto abierta para respuestas extensas',
        keywords: ['textarea', 'largo', 'parrafo', 'comentario'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionLongText', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionNumber',
        title: 'Número',
        description: 'Entrada numérica con mínimo y máximo',
        keywords: ['numero', 'edad', 'number', 'cantidad'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionNumber', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionSingleChoice',
        title: 'Opción única',
        description: 'Selección exclusiva con codificación numérica',
        keywords: ['radio', 'unica', 'opcion', 'single'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionSingleChoice', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionMultiChoice',
        title: 'Opción múltiple',
        description: 'Casillas de selección múltiple',
        keywords: ['checkbox', 'multiple', 'varias'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionMultiChoice', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionLikert',
        title: 'Escala Likert',
        description: 'Escala psicométrica 1-5 con soporte de ítem invertido',
        keywords: ['likert', 'escala', 'psicometrica', 'invertido'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionLikert', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionMatrix',
        title: 'Matriz psicométrica',
        description: 'Múltiples ítems con escala compartida y variable_code por fila',
        keywords: ['matriz', 'matrix', 'tabla', 'bateria'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionMatrix', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionFile',
        title: 'Archivo adjunto',
        description: 'Carga segura de documentos (PDF, PNG, JPG)',
        keywords: ['archivo', 'file', 'upload', 'pdf'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionFile', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionGroup',
        title: 'Grupo aleatorizable',
        description: 'Contenedor que permite permutar el orden de sus preguntas',
        keywords: ['grupo', 'group', 'aleatorio', 'random'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({
                    type: 'questionGroup',
                    attrs: { block_id: generateUuid(), randomize_children: true },
                    content: [{ type: 'questionLikert', attrs: { block_id: generateUuid() } }],
                })
                .run();
        },
    },
    {
        id: 'questionConsent',
        title: 'Consentimiento / Legal',
        description: 'Casilla de aceptación obligatoria para privacidad o consentimiento informado',
        keywords: ['consentimiento', 'legal', 'privacidad', 'terminos', 'consent'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionConsent', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionDropdown',
        title: 'Lista desplegable',
        description: 'Selector compacto para listas largas de opciones',
        keywords: ['dropdown', 'select', 'lista', 'desplegable'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionDropdown', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionDate',
        title: 'Fecha / Hora',
        description: 'Selector de fecha con rango mínimo/máximo y hora opcional',
        keywords: ['fecha', 'date', 'hora', 'calendario'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionDate', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionEmail',
        title: 'Correo electrónico',
        description: 'Campo de correo con validación de formato',
        keywords: ['correo', 'email', 'mail'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionEmail', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionPhone',
        title: 'Teléfono',
        description: 'Entrada telefónica optimizada para móvil',
        keywords: ['telefono', 'phone', 'celular', 'whatsapp'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionPhone', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionBoolean',
        title: 'Sí / No',
        description: 'Respuesta binaria rápida codificada como 1 / 0',
        keywords: ['si', 'no', 'boolean', 'binaria'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionBoolean', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionNps',
        title: 'NPS (0–10)',
        description: 'Escala Net Promoter Score del 0 al 10 con extremos etiquetados',
        keywords: ['nps', 'recomendacion', 'promotor', 'escala'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionNps', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionRating',
        title: 'Calificación (Estrellas)',
        description: 'Puntuación visual con estrellas (1 a 5 o hasta 10)',
        keywords: ['estrellas', 'rating', 'calificacion', 'star'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionRating', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionSlider',
        title: 'Deslizador / Slider',
        description: 'Escala continua deslizable con mínimo, máximo y paso',
        keywords: ['slider', 'deslizador', 'rango', 'vas'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionSlider', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionRanking',
        title: 'Ordenamiento / Ranking',
        description: 'Permite al encuestado ordenar opciones por prioridad',
        keywords: ['ranking', 'ordenar', 'prioridad', 'orden'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionRanking', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionUrl',
        title: 'URL / Sitio web',
        description: 'Campo para enlaces con validación http(s)',
        keywords: ['url', 'link', 'enlace', 'web'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionUrl', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'questionSignature',
        title: 'Firma digital',
        description: 'Recuadro táctil o con mouse para capturar firma',
        keywords: ['firma', 'signature', 'rubrica'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'questionSignature', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'hiddenField',
        title: 'Campo oculto',
        description: 'Captura parámetros de la URL (UTM, IDs) sin mostrarse al encuestado',
        keywords: ['oculto', 'hidden', 'utm', 'parametro'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'hiddenField', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'contentCallout',
        title: 'Aviso / Instrucción',
        description: 'Bloque destacado para indicaciones o notas importantes',
        keywords: ['aviso', 'callout', 'nota', 'instruccion', 'alerta'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'contentCallout', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
    {
        id: 'pageBreak',
        title: 'Salto de página',
        description: 'Divide el instrumento en páginas independientes',
        keywords: ['pagina', 'page', 'salto', 'break'],
        command: ({ editor, range }) => {
            editor
                .chain()
                .focus()
                .deleteRange(range)
                .insertContent({ type: 'pageBreak', attrs: { block_id: generateUuid() } })
                .run();
        },
    },
];

interface SlashMenuListProps {
    items: SlashCommandItem[];
    command: (item: SlashCommandItem) => void;
}

interface SlashMenuListHandle {
    onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

const SlashMenuList = forwardRef<SlashMenuListHandle, SlashMenuListProps>(({ items, command }, ref) => {
    const [selectedIndex, setSelectedIndex] = useState(0);

    useEffect(() => {
        setSelectedIndex(0);
    }, [items]);

    useImperativeHandle(ref, () => ({
        onKeyDown: ({ event }) => {
            if (items.length === 0) return false;
            if (event.key === 'ArrowUp') {
                setSelectedIndex((prev) => (prev + items.length - 1) % items.length);
                return true;
            }
            if (event.key === 'ArrowDown') {
                setSelectedIndex((prev) => (prev + 1) % items.length);
                return true;
            }
            if (event.key === 'Enter') {
                const selected = items[selectedIndex];
                if (selected) command(selected);
                return true;
            }
            return false;
        },
    }));

    if (items.length === 0) {
        return (
            <div className="bg-popover text-popover-foreground w-72 rounded-lg border p-2 text-xs shadow-lg">
                Sin bloques coincidentes
            </div>
        );
    }

    return (
        <div className="bg-popover text-popover-foreground max-h-80 w-80 overflow-y-auto rounded-lg border p-1 shadow-lg">
            <div className="text-muted-foreground px-2 py-1 text-[11px] font-medium">Insertar bloque</div>
            {items.map((item, idx) => (
                <button
                    key={item.id}
                    type="button"
                    onClick={() => command(item)}
                    className={`flex w-full flex-col rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                        idx === selectedIndex ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'
                    }`}
                >
                    <span className="font-medium">{item.title}</span>
                    <span className="text-muted-foreground text-[11px]">{item.description}</span>
                </button>
            ))}
        </div>
    );
});
SlashMenuList.displayName = 'SlashMenuList';

export const SlashCommand = Extension.create({
    name: 'slashCommand',

    addProseMirrorPlugins() {
        return [
            Suggestion<SlashCommandItem>({
                editor: this.editor,
                char: '/',
                items: ({ query }) => {
                    const q = query.trim().toLowerCase();
                    if (!q) return SLASH_COMMANDS;
                    return SLASH_COMMANDS.filter(
                        (item) =>
                            item.title.toLowerCase().includes(q) ||
                            item.description.toLowerCase().includes(q) ||
                            item.keywords.some((k) => k.includes(q)),
                    );
                },
                command: ({ editor, range, props }) => {
                    props.command({ editor, range });
                },
                render: () => {
                    let component: ReactRenderer<SlashMenuListHandle, SlashMenuListProps> | null = null;
                    let container: HTMLDivElement | null = null;

                    const positionContainer = (props: SuggestionProps<SlashCommandItem>) => {
                        if (!container || !props.clientRect) return;
                        const rect = props.clientRect();
                        if (!rect) return;
                        container.style.top = `${rect.bottom + window.scrollY + 6}px`;
                        container.style.left = `${Math.min(rect.left + window.scrollX, window.innerWidth - 340)}px`;
                    };

                    return {
                        onStart: (props) => {
                            container = document.createElement('div');
                            container.style.position = 'absolute';
                            container.style.zIndex = '50';
                            document.body.appendChild(container);

                            component = new ReactRenderer(SlashMenuList, {
                                props: {
                                    items: props.items,
                                    command: props.command,
                                },
                                editor: props.editor,
                            });

                            container.appendChild(component.element);
                            positionContainer(props);
                        },
                        onUpdate: (props) => {
                            component?.updateProps({
                                items: props.items,
                                command: props.command,
                            });
                            positionContainer(props);
                        },
                        onKeyDown: (props) => {
                            if (props.event.key === 'Escape') {
                                container?.remove();
                                container = null;
                                return true;
                            }
                            return component?.ref?.onKeyDown(props) ?? false;
                        },
                        onExit: () => {
                            component?.destroy();
                            component = null;
                            container?.remove();
                            container = null;
                        },
                    };
                },
            }),
        ];
    },
});
