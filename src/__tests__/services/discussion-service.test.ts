import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateDiscussion } from "@/src/lib/services/discussion-service";
import { DiscussionInputData } from "@/src/types/discussion-form-data";
import { deleteFromMinIO, uploadFileToMinIO } from "@/src/utils/minio/client";
import { createClient } from "@/src/utils/supabase/client";

vi.mock("@/src/utils/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("@/src/utils/minio/client", () => ({
  deleteFromMinIO: vi.fn(),
  uploadFileToMinIO: vi.fn(),
}));

const discussion = {
  id: "d1",
  creator: "user-1",
  title: "New title",
  body: "New body",
  files: ["discussions/d1/old.png", "discussions/d1/kept.png"],
} as DiscussionInputData;
const keptFiles = ["discussions/d1/kept.png"];

function mockSupabase(updateError: { message: string } | null = null) {
  const update = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: updateError }) }));
  vi.mocked(createClient).mockReturnValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
    from: vi.fn(() => ({ update })),
  } as unknown as ReturnType<typeof createClient>);
  return update;
}

describe("updateDiscussion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.mocked(uploadFileToMinIO).mockImplementation(async (file) => {
      if (file.name === "bad.png") throw new Error("upload failed");
    });
  });

  it("saves the edits and the uploaded files when one upload fails", async () => {
    const update = mockSupabase();

    const result = await updateDiscussion(discussion, [new File(["a"], "ok.png"), new File(["b"], "bad.png")], keptFiles);

    expect(result).toEqual({ success: true, message: "Changes saved, but 1 file(s) failed to upload." });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "New title",
        body: "New body",
        files: ["discussions/d1/ok.png", "discussions/d1/kept.png"],
      }),
    );
    expect(vi.mocked(deleteFromMinIO).mock.calls).toEqual([["discussions/d1/old.png"]]);
  });

  it("keeps the removed files when the update fails", async () => {
    mockSupabase({ message: "database error" });

    const result = await updateDiscussion(discussion, [], keptFiles);

    expect(result.success).toBe(false);
    expect(deleteFromMinIO).not.toHaveBeenCalled();
  });

  it("does not delete a new file that replaces a removed one with the same name", async () => {
    mockSupabase();

    await updateDiscussion(discussion, [new File(["a"], "old.png")], keptFiles);

    expect(deleteFromMinIO).not.toHaveBeenCalled();
  });
});
