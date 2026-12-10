import { Fragment, type ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
    const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return tokens.map((token, idx) => {
        if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
            return (
                <strong key={idx} className="font-semibold">
                    {token.slice(2, -2)}
                </strong>
            );
        }
        if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
            return (
                <em key={idx} className="italic">
                    {token.slice(1, -1)}
                </em>
            );
        }
        if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
            return (
                <code key={idx} className="bg-muted rounded px-1 py-0.5 font-mono text-xs">
                    {token.slice(1, -1)}
                </code>
            );
        }
        return <Fragment key={idx}>{token}</Fragment>;
    });
}

export function MarkdownContent({ content }: { content: string }) {
    const lines = content.split('\n');
    const elements: ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i].trimEnd();

        if (line.trim() === '') {
            i++;
            continue;
        }

        const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
        if (headingMatch) {
            const level = headingMatch[1].length;
            const text = renderInline(headingMatch[2]);
            if (level === 1) {
                elements.push(
                    <h1 key={i} className="text-2xl font-bold tracking-tight">
                        {text}
                    </h1>,
                );
            } else if (level === 2) {
                elements.push(
                    <h2 key={i} className="text-xl font-semibold tracking-tight">
                        {text}
                    </h2>,
                );
            } else if (level === 3) {
                elements.push(
                    <h3 key={i} className="text-lg font-semibold">
                        {text}
                    </h3>,
                );
            } else {
                elements.push(
                    <h4 key={i} className="text-base font-semibold">
                        {text}
                    </h4>,
                );
            }
            i++;
            continue;
        }

        if (line.startsWith('> ')) {
            elements.push(
                <blockquote key={i} className="border-primary/40 text-muted-foreground border-l-2 pl-3 italic">
                    {renderInline(line.slice(2))}
                </blockquote>,
            );
            i++;
            continue;
        }

        if (/^[-*]\s+/.test(line)) {
            const items: ReactNode[] = [];
            const startIdx = i;
            while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
                items.push(<li key={i}>{renderInline(lines[i].replace(/^[-*]\s+/, ''))}</li>);
                i++;
            }
            elements.push(
                <ul key={startIdx} className="list-disc space-y-1 pl-5 text-sm">
                    {items}
                </ul>,
            );
            continue;
        }

        if (/^\d+\.\s+/.test(line)) {
            const items: ReactNode[] = [];
            const startIdx = i;
            while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
                items.push(<li key={i}>{renderInline(lines[i].replace(/^\d+\.\s+/, ''))}</li>);
                i++;
            }
            elements.push(
                <ol key={startIdx} className="list-decimal space-y-1 pl-5 text-sm">
                    {items}
                </ol>,
            );
            continue;
        }

        elements.push(
            <p key={i} className="text-sm leading-relaxed">
                {renderInline(line)}
            </p>,
        );
        i++;
    }

    return <div className="space-y-2">{elements}</div>;
}
