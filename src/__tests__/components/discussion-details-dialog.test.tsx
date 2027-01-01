import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DiscussionDetailsDialog from "@/src/components/admin/discussions/discussion-details-dialog";

vi.mock("@/src/components/custom/markdown-viewer", () => ({
  MarkdownViewer: ({ source }: { source: string }) => <div>{source}</div>,
}));

vi.mock("@/src/components/custom/files-display", () => ({
  FilesDisplay: ({ files }: { files: any[] }) => <div data-testid="files-count">{files.length}</div>,
}));

vi.mock("@/src/components/custom/user-hover-card", () => ({
  UserHoverCard: () => <div>User</div>,
}));

describe("DiscussionDetailsDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("fetches file metadata in batches of 50", async () => {
    const paths = Array.from({ length: 55 }, (_, i) => `discussions/d1/file-${i}.png`);
    const fetchMock = vi.fn(async (url: string) => {
      const parsed = new URL(url, "http://localhost");
      const batchPaths = parsed.searchParams.getAll("paths");
      return {
        ok: true,
        json: async () => batchPaths.map((path) => ({ path, name: path.split("/").pop(), preview: `https://cdn/${path}` })),
      } as any;
    });
    vi.stubGlobal("fetch", fetchMock);

    const discussion: any = {
      id: "d1",
      title: "Test discussion",
      body: "Body",
      category: "general",
      status: "open",
      created_at: "2026-01-01T00:00:00Z",
      files: paths,
      creator: { id: "u1", username: "alice" },
      replies: 0,
      upvotes: 0,
      downvotes: 0,
      tags: [],
    };

    render(<DiscussionDetailsDialog discussion={discussion} onClose={() => {}} />);

    await waitFor(() => {
      expect(screen.getByTestId("files-count")).toHaveTextContent("55");
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    const firstUrl = new URL(fetchMock.mock.calls[0][0] as string, "http://localhost");
    const secondUrl = new URL(fetchMock.mock.calls[1][0] as string, "http://localhost");
    expect(firstUrl.searchParams.getAll("paths")).toHaveLength(50);
    expect(secondUrl.searchParams.getAll("paths")).toHaveLength(5);
  });
});
