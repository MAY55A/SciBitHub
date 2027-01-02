import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

const subscribe = () => () => {};

/**
 * Colour mode for the markdown viewer/editor.
 * The server doesn't know the visitor's theme, and React doesn't correct a mismatched
 * attribute during hydration, so start from the app's default theme (dark) and switch
 * to the real one once hydrated.
 */
export function useMarkdownColorMode(): "dark" | "light" {
    const { resolvedTheme } = useTheme();
    const isHydrated = useSyncExternalStore(subscribe, () => true, () => false);

    return isHydrated && resolvedTheme === "light" ? "light" : "dark";
}
