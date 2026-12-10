import { createContext, useContext } from 'react';

interface EditorContextValue {
    selectedBlockId: string | null;
    onSelectBlock: (blockId: string | null) => void;
}

export const EditorContext = createContext<EditorContextValue>({
    selectedBlockId: null,
    onSelectBlock: () => {},
});

export function useEditorSelection(): EditorContextValue {
    return useContext(EditorContext);
}
