"use client";

import MDEditor from "@uiw/react-md-editor";
import { useMarkdownColorMode } from "@/src/hooks/use-markdown-color-mode";

export const MarkdownViewer = ({ source, className, style }: { source: string, className?: string, style?: React.CSSProperties }) => {
    const colorMode = useMarkdownColorMode();

    return (
        <div data-color-mode={colorMode}>
            <MDEditor.Markdown
                source={source}
                className={className}
                style={{ backgroundColor: 'transparent', fontFamily: "Courier New, Courier, monospace", ...style }}
            />
        </div>
    );
}