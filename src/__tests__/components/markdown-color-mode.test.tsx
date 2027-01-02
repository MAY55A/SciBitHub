import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MarkdownEditor } from "@/src/components/custom/markdown-editor";
import { MarkdownViewer } from "@/src/components/custom/markdown-viewer";

const theme = vi.hoisted(() => ({ resolvedTheme: undefined as string | undefined }));
vi.mock("next-themes", () => ({ useTheme: () => theme }));

describe.each([
    ["MarkdownViewer", <MarkdownViewer key="viewer" source="Hello" />],
    ["MarkdownEditor", <MarkdownEditor key="editor" value="Hello" onChange={() => {}} />],
])("%s colour mode after a full page load", (_name, element) => {
    let container: HTMLDivElement;
    let root: Root | undefined;

    beforeEach(() => {
        vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
        container = document.createElement("div");
        document.body.appendChild(container);
    });

    afterEach(async () => {
        await act(async () => root?.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    it.each(["dark", "light"])("matches the %s theme", async (resolvedTheme) => {
        // next-themes doesn't know the theme on the server
        theme.resolvedTheme = undefined;
        container.innerHTML = renderToString(element);

        theme.resolvedTheme = resolvedTheme;
        await act(async () => {
            root = hydrateRoot(container, element);
        });

        expect(container.querySelector("[data-color-mode]")).toHaveAttribute("data-color-mode", resolvedTheme);
    });
});
