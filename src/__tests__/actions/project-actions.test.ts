import { beforeEach, describe, expect, it, vi } from "vitest";
import { hardDeleteProject } from "@/src/lib/actions/project-actions";
import { createClient } from "@/src/utils/supabase/server";
import { deleteFromMinIO } from "@/src/utils/minio/client";

vi.mock("@/src/utils/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/src/utils/minio/client", () => ({
  deleteFromMinIO: vi.fn(),
}));

function mockSupabase() {
  const storageRemove = vi.fn().mockResolvedValue({ error: null });
  const projectSingle = vi.fn().mockResolvedValue({
    data: { name: "Project Alpha", creator: null },
    error: null,
  });
  const projectSelect = vi.fn().mockReturnValue({ single: projectSingle });
  const projectEq = vi.fn().mockReturnValue({ select: projectSelect });
  const projectDelete = vi.fn().mockReturnValue({ eq: projectEq });

  const client = {
    from: vi.fn((table: string) => {
      if (table === "projects") return { delete: projectDelete };
      throw new Error(`Unexpected table: ${table}`);
    }),
    storage: {
      from: vi.fn(() => ({
        remove: storageRemove,
      })),
    },
  };

  vi.mocked(createClient).mockResolvedValue(client as never);
  return { client, storageRemove, projectDelete };
}

describe("hardDeleteProject", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes MinIO files using the project prefix without a leading slash", async () => {
    mockSupabase();
    vi.mocked(deleteFromMinIO).mockResolvedValue(undefined as never);

    const res = await hardDeleteProject("project-123");

    expect(deleteFromMinIO).toHaveBeenCalledWith("projects/project-123", true);
    expect(res).toEqual({ success: true, message: "Project deleted successfully." });
  });
});
