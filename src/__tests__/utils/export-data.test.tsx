import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import saveAs from "file-saver";
import { ExportData } from "@/src/components/results/export-data";

const { toast } = vi.hoisted(() => ({
  toast: vi.fn(),
}));

vi.mock("@/src/hooks/use-toast", () => ({
  useToast: () => ({ toast }),
}));

vi.mock("file-saver", () => ({
  default: vi.fn(),
}));

describe("ExportData", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    { failures: 0, success: true },
    { failures: 1, success: true },
    { failures: 2, success: false },
  ])(
    "handles $failures failed downloads out of 10 files",
    async ({ failures, success }) => {
      const files = new Map(
        Array.from({ length: 10 }, (_, i) => [
          `file-${i}.txt`,
          `path-${i}`,
        ]),
      );

      const fetchMock = vi.fn(async (url: string) => {
        if (url.startsWith("/api/")) {
          return {
            ok: true,
            json: async () =>
              Array.from({ length: 10 }, (_, i) => ({
                path: `path-${i}`,
                preview: `https://example.com/file-${i}`,
              })),
          };
        }

        const index = Number(url.split("file-")[1]);

        if (index < failures) {
          throw new Error("Network error");
        }

        return {
          ok: true,
          blob: async () => new Blob(["file content"]),
        };
      });

      vi.stubGlobal("fetch", fetchMock);

      render(
        <ExportData
          task="test"
          data={Array.from({ length: 5 }, (_, i) => ({ id: i }))}
          files={files}
        />,
      );

      fireEvent.click(screen.getByRole("button"));

      await waitFor(() => {
        expect(toast).toHaveBeenCalledWith(
          expect.objectContaining({
            title: success ? "Export successful" : "Error exporting data",
          }),
        );
      });

      expect(saveAs).toHaveBeenCalledTimes(success ? 1 : 0);

      if (success) {
        expect(toast).toHaveBeenCalledWith(
          expect.objectContaining({
            description: expect.stringContaining(`${failures} missing files`),
          }),
        );
      }
    },
  );
});
