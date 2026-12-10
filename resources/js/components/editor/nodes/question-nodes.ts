import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { generateUuid } from '../extensions/unique-block-id';
import { QuestionNodeView } from './question-node-view';

function baseQuestionAttributes(defaultLabel: string) {
    return {
        block_id: { default: null },
        label: { default: defaultLabel },
        help_text: { default: '' },
        required: { default: false },
        clear_value_on_hide: { default: true },
        variable_code: { default: '' },
        dimension_code: { default: null },
        is_reversed: { default: false },
        weight: { default: 1 },
    };
}

function createQuestionNode(name: string, defaultLabel: string, extraAttrs: Record<string, unknown> = {}) {
    return Node.create({
        name,
        group: 'block',
        atom: true,
        draggable: true,

        addAttributes() {
            return {
                ...baseQuestionAttributes(defaultLabel),
                ...extraAttrs,
            };
        },

        parseHTML() {
            return [{ tag: `div[data-type="${name}"]` }];
        },

        renderHTML({ HTMLAttributes }) {
            return ['div', mergeAttributes(HTMLAttributes, { 'data-type': name })];
        },

        addNodeView() {
            return ReactNodeViewRenderer(QuestionNodeView);
        },
    });
}

export const QuestionShortTextNode = createQuestionNode('questionShortText', 'Pregunta de texto corto');
export const QuestionLongTextNode = createQuestionNode('questionLongText', 'Pregunta de texto largo');
export const QuestionNumberNode = createQuestionNode('questionNumber', 'Pregunta numérica', {
    min: { default: null },
    max: { default: null },
    step: { default: 1 },
});
export const QuestionSingleChoiceNode = createQuestionNode('questionSingleChoice', 'Pregunta de opción única', {
    options: {
        default: () => [
            { id: generateUuid(), label: 'Opción 1', numeric_value: 1 },
            { id: generateUuid(), label: 'Opción 2', numeric_value: 2 },
        ],
    },
});
export const QuestionMultiChoiceNode = createQuestionNode('questionMultiChoice', 'Pregunta de opción múltiple', {
    options: {
        default: () => [
            { id: generateUuid(), label: 'Opción 1', numeric_value: 1 },
            { id: generateUuid(), label: 'Opción 2', numeric_value: 2 },
        ],
    },
});
export const QuestionLikertNode = createQuestionNode('questionLikert', 'Ítem de escala Likert', {
    options: {
        default: () => [
            { id: generateUuid(), label: 'Totalmente en desacuerdo', numeric_value: 1 },
            { id: generateUuid(), label: 'En desacuerdo', numeric_value: 2 },
            { id: generateUuid(), label: 'Neutral', numeric_value: 3 },
            { id: generateUuid(), label: 'De acuerdo', numeric_value: 4 },
            { id: generateUuid(), label: 'Totalmente de acuerdo', numeric_value: 5 },
        ],
    },
});
export const QuestionFileNode = createQuestionNode('questionFile', 'Adjuntar documento', {
    allowed_mimes: { default: () => ['application/pdf', 'image/png', 'image/jpeg'] },
    max_size_kb: { default: 5120 },
});
