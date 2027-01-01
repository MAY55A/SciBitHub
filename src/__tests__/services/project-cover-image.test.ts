import { beforeEach, describe, expect, it, vi } from "vitest";
import { uploadCoverImage } from "@/src/lib/services/project-service";
import { base64ToFile } from "@/src/utils/utils";

vi.mock("@/src/utils/utils", async () => {
  const actual = await vi.importActual<typeof import("@/src/utils/utils")>("@/src/utils/utils");
  return {
    ...actual,
    base64ToFile: vi.fn(),
  };
});

function mockSupabase() {
  const upload = vi.fn().mockResolvedValue({ error: null });
  const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl: "https://cdn.test/projects/cover.png" } });
  const projectUpdateEq = vi.fn().mockResolvedValue({ error: null });
  const projectUpdate = vi.fn().mockReturnValue({ eq: projectUpdateEq });

  const client = {
    storage: {
      from: vi.fn(() => ({
        upload,
        getPublicUrl,
      })),
    },
    from: vi.fn((table: string) => {
      if (table === "projects") return { update: projectUpdate };
      throw new Error(`Unexpected table: ${table}`);
    }),
  };

  return { client, upload, getPublicUrl, projectUpdate, projectUpdateEq };
}

describe("uploadCoverImage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uploads with upsert so first-time cover images succeed", async () => {
    const blob = new Blob(["img"], { type: "image/png" });
    vi.mocked(base64ToFile).mockReturnValue(blob as never);
    const { client, upload, projectUpdate, projectUpdateEq } = mockSupabase();

    const res = await uploadCoverImage(client as never, "data:image/png;base64,abc", "project-1");

    expect(upload).toHaveBeenCalledWith("cover_images/project-1", blob, { upsert: true });
    expect(projectUpdate).toHaveBeenCalledWith({
      cover_image: expect.stringContaining("https://cdn.test/projects/cover.png?v="),
    });
    expect(projectUpdateEq).toHaveBeenCalledWith("id", "project-1");
    expect(res).toEqual({ success: true, message: "Cover image updated successfully!" });
  });

  it("returns failure when storage upload fails", async () => {
    const blob = new Blob(["img"], { type: "image/png" });
    vi.mocked(base64ToFile).mockReturnValue(blob as never);
    const { client, upload } = mockSupabase();
    upload.mockResolvedValue({ error: { message: "boom" } });

    const res = await uploadCoverImage(client as never, "data:image/png;base64,abc", "project-1");

    expect(res).toEqual({ success: false, message: "Failed to upload cover image" });
  });
});
