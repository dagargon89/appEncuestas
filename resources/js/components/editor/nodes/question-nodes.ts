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
export const QuestionConsentNode = createQuestionNode('questionConsent', 'Consentimiento informado', {
    required: { default: true },
    consent_text: { default: 'He leído y acepto los términos y el aviso de privacidad.' },
});
export const QuestionDropdownNode = createQuestionNode('questionDropdown', 'Lista desplegable', {
    options: {
        default: () => [
            { id: generateUuid(), label: 'Opción 1', numeric_value: 1 },
            { id: generateUuid(), label: 'Opción 2', numeric_value: 2 },
            { id: generateUuid(), label: 'Opción 3', numeric_value: 3 },
        ],
    },
});
export const QuestionDateNode = createQuestionNode('questionDate', 'Fecha', {
    min_date: { default: null },
    max_date: { default: null },
    include_time: { default: false },
});
export const QuestionEmailNode = createQuestionNode('questionEmail', 'Correo electrónico');
export const QuestionPhoneNode = createQuestionNode('questionPhone', 'Teléfono');
export const QuestionBooleanNode = createQuestionNode('questionBoolean', 'Pregunta de Sí / No', {
    yes_label: { default: 'Sí' },
    no_label: { default: 'No' },
});
export const QuestionNpsNode = createQuestionNode('questionNps', '¿Qué tan probable es que nos recomiendes?', {
    min: { default: 0 },
    max: { default: 10 },
    min_label: { default: 'Nada probable' },
    max_label: { default: 'Muy probable' },
});
export const QuestionRatingNode = createQuestionNode('questionRating', 'Calificación con estrellas', {
    min: { default: 1 },
    max: { default: 5 },
});
export const QuestionSliderNode = createQuestionNode('questionSlider', 'Deslizador numérico', {
    min: { default: 0 },
    max: { default: 100 },
    step: { default: 1 },
    min_label: { default: 'Mínimo' },
    max_label: { default: 'Máximo' },
});
export const QuestionRankingNode = createQuestionNode('questionRanking', 'Ordena por prioridad', {
    options: {
        default: () => [
            { id: generateUuid(), label: 'Elemento 1', numeric_value: 1 },
            { id: generateUuid(), label: 'Elemento 2', numeric_value: 2 },
            { id: generateUuid(), label: 'Elemento 3', numeric_value: 3 },
        ],
    },
});
export const QuestionUrlNode = createQuestionNode('questionUrl', 'Sitio web o enlace');
export const QuestionSignatureNode = createQuestionNode('questionSignature', 'Firma digital');
export const HiddenFieldNode = createQuestionNode('hiddenField', 'Campo oculto (UTM / parámetro)', {
    url_param: { default: 'utm_source' },
    default_value: { default: '' },
});
export const ContentCalloutNode = createQuestionNode('contentCallout', 'Instrucción importante', {
    tone: { default: 'info' },
    title: { default: 'Instrucción importante' },
    content: { default: 'Lee cuidadosamente antes de continuar.' },
});

export const ALL_QUESTION_NODES = [
    QuestionShortTextNode,
    QuestionLongTextNode,
    QuestionNumberNode,
    QuestionSingleChoiceNode,
    QuestionMultiChoiceNode,
    QuestionLikertNode,
    QuestionFileNode,
    QuestionConsentNode,
    QuestionDropdownNode,
    QuestionDateNode,
    QuestionEmailNode,
    QuestionPhoneNode,
    QuestionBooleanNode,
    QuestionNpsNode,
    QuestionRatingNode,
    QuestionSliderNode,
    QuestionRankingNode,
    QuestionUrlNode,
    QuestionSignatureNode,
    HiddenFieldNode,
    ContentCalloutNode,
];
