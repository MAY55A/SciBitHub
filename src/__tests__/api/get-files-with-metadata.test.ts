import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/get-files-with-metadata/route";
import { createClient } from "@/src/utils/supabase/server";
import { getFileWithMetadata } from "@/src/utils/minio/client";

vi.mock("@/src/utils/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/src/utils/minio/client", () => ({
  getFileWithMetadata: vi.fn(),
}));

function mockSupabase(userId: string | null = "user-1") {
  const client = {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: userId ? { id: userId } : null },
      }),
    },
  };

  vi.mocked(createClient).mockResolvedValue(client as never);
  return client;
}

describe("GET /api/get-files-with-metadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when the user is not authenticated", async () => {
    mockSupabase(null);

    const req = new Request("http://localhost/api/get-files-with-metadata?paths=projects/1/file.txt");
    const res = await GET(req);

    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(getFileWithMetadata).not.toHaveBeenCalled();
  });

  it("returns file metadata for authenticated users", async () => {
    mockSupabase("user-1");
    vi.mocked(getFileWithMetadata).mockResolvedValue({
      path: "projects/1/file.txt",
      preview: "https://example.com/file.txt",
      name: "file.txt",
      type: "text/plain",
      size: 12,
    } as never);

    const req = new Request("http://localhost/api/get-files-with-metadata?paths=projects/1/file.txt");
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(getFileWithMetadata).toHaveBeenCalledWith("projects/1/file.txt");
    expect(body).toEqual([
      {
        path: "projects/1/file.txt",
        preview: "https://example.com/file.txt",
        name: "file.txt",
        type: "text/plain",
        size: 12,
      },
    ]);
  });
});
