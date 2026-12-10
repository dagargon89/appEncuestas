import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

const BLOCK_NODE_TYPES = new Set([
    'questionShortText',
    'questionLongText',
    'questionNumber',
    'questionSingleChoice',
    'questionMultiChoice',
    'questionLikert',
    'questionMatrix',
    'questionFile',
    'questionConsent',
    'questionDropdown',
    'questionDate',
    'questionEmail',
    'questionPhone',
    'questionBoolean',
    'questionNps',
    'questionRating',
    'questionSlider',
    'questionRanking',
    'questionUrl',
    'questionSignature',
    'hiddenField',
    'contentCallout',
    'pageBreak',
    'questionGroup',
]);

export function generateUuid(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export const UniqueBlockId = Extension.create({
    name: 'uniqueBlockId',

    addProseMirrorPlugins() {
        return [
            new Plugin({
                key: new PluginKey('uniqueBlockId'),
                appendTransaction(_transactions, _oldState, newState) {
                    const seen = new Set<string>();
                    let tr = newState.tr;
                    let modified = false;

                    newState.doc.descendants((node, pos) => {
                        if (!BLOCK_NODE_TYPES.has(node.type.name)) {
                            return;
                        }

                        const currentId = node.attrs.block_id as string | null | undefined;
                        if (!currentId || seen.has(currentId)) {
                            const nextId = generateUuid();
                            seen.add(nextId);
                            tr = tr.setNodeMarkup(pos, undefined, {
                                ...node.attrs,
                                block_id: nextId,
                            });
                            modified = true;
                        } else {
                            seen.add(currentId);
                        }
                    });

                    return modified ? tr : null;
                },
            }),
        ];
    },
});
