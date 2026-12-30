import { beforeEach, describe, expect, it, vi } from "vitest";
import { createContribution } from "@/src/lib/services/contribution-service";
import { ModerationLevel } from "@/src/types/enums";
import { createClient } from "@/src/utils/supabase/client";
import { deleteFromMinIO, uploadFileToMinIO } from "@/src/utils/minio/client";

vi.mock("@/src/utils/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("@/src/utils/minio/client", () => ({
  deleteFromMinIO: vi.fn(),
  uploadFileToMinIO: vi.fn(),
}));

function mockSupabase(insertResult: { data: any; error: any } = { data: { id: "contribution-1", task: { project: { creator: null } } }, error: null }) {
  const single = vi.fn().mockResolvedValue(insertResult);
  const select = vi.fn(() => ({ single }));
  const insert = vi.fn(() => ({ select }));
  const client = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
    from: vi.fn(() => ({ insert })),
  };
  vi.mocked(createClient).mockReturnValue(client as never);
  return { client, insert, select, single };
}

function dataWithFiles(...names: string[]) {
  return {
    attachments: {
      files: names.map((name) => new File([name], name, { type: "text/plain" })) as unknown as FileList,
    },
  };
}

describe("createContribution upload cleanup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(uploadFileToMinIO).mockResolvedValue(undefined);
    vi.mocked(deleteFromMinIO).mockResolvedValue(undefined);
  });

  it("keeps uploaded objects when the contribution is saved", async () => {
    const { insert } = mockSupabase();

    await expect(createContribution(dataWithFiles("one.txt"), "task-1", ModerationLevel.STRICT))
      .resolves.toEqual({ success: true, message: "Contribution saved successfully" });

    expect(insert).toHaveBeenCalledOnce();
    expect(uploadFileToMinIO).toHaveBeenCalledOnce();
    expect(deleteFromMinIO).not.toHaveBeenCalled();
  });

  it("waits for sibling uploads and removes successful ones after a partial upload failure", async () => {
    mockSupabase();
    let finishSlowUpload!: () => void;
    const slowUpload = new Promise<void>((resolve) => { finishSlowUpload = resolve; });
    vi.mocked(uploadFileToMinIO)
      .mockImplementationOnce(() => slowUpload)
      .mockRejectedValueOnce(new Error("storage unavailable"));

    const submission = createContribution(dataWithFiles("slow.txt", "failed.txt"), "task-1", ModerationLevel.STRICT);
    await vi.waitFor(() => expect(uploadFileToMinIO).toHaveBeenCalledTimes(2));
    expect(deleteFromMinIO).not.toHaveBeenCalled();
    finishSlowUpload();

    await expect(submission).rejects.toThrow("Failed to upload file: failed.txt");
    expect(deleteFromMinIO).toHaveBeenCalledOnce();
    const successfulUploadPath = vi.mocked(uploadFileToMinIO).mock.calls[0][1];
    expect(deleteFromMinIO).toHaveBeenCalledWith(successfulUploadPath, false, true);
  });

  it("removes every uploaded object when the contribution insert fails", async () => {
    const { insert } = mockSupabase({ data: null, error: { message: "database unavailable" } });
    await expect(createContribution(dataWithFiles("one.txt", "two.txt"), "task-1", ModerationLevel.STRICT))
      .resolves.toEqual({ success: false, message: "Failed to save contribution" });

    expect(insert).toHaveBeenCalledOnce();
    expect(deleteFromMinIO).toHaveBeenCalledTimes(2);
  });

  it("keeps the original submission failure identifiable when cleanup also fails", async () => {
    mockSupabase({ data: null, error: { message: "database unavailable" } });
    vi.mocked(deleteFromMinIO).mockRejectedValue(new Error("MinIO delete denied"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(createContribution(dataWithFiles("one.txt"), "task-1", ModerationLevel.STRICT))
      .resolves.toEqual({
        success: false,
        message: "Failed to save contribution. Cleanup also failed: MinIO delete denied",
      });

    expect(consoleError).toHaveBeenCalledWith("Error cleaning up contribution uploads:", [
      expect.objectContaining({ message: "MinIO delete denied" }),
    ]);
    consoleError.mockRestore();
  });
});
