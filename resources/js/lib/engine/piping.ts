import { type AnswersMap } from './logic';

const PIPING_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)(?:\s*\|\s*([^}]+?))?\s*\}\}/g;

export function resolvePiping(
    template: string,
    answers: AnswersMap,
    urlParams: Record<string, string> = {},
): string {
    if (!template || !template.includes('{{')) return template;

    return template.replace(PIPING_REGEX, (_match, rawKey: string, fallback?: string) => {
        const key = rawKey.trim();
        let value: unknown;

        if (key.startsWith('url.')) {
            const paramName = key.slice(4);
            value = urlParams[paramName];
        } else {
            value = answers[key];
        }

        if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
            return fallback ? fallback.trim() : '';
        }

        return Array.isArray(value) ? value.join(', ') : String(value);
    });
}
