import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateDiscussion } from "@/src/lib/services/discussion-service";
import { createClient } from "@/src/utils/supabase/client";
import { deleteFromMinIO, uploadFileToMinIO } from "@/src/utils/minio/client";
import { DiscussionInputData } from "@/src/types/discussion-form-data";

vi.mock("@/src/utils/supabase/client", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/src/utils/minio/client", () => ({
  uploadFileToMinIO: vi.fn(),
  deleteFromMinIO: vi.fn(),
}));

interface MockSupabaseOptions {
  userId?: string | null;
  dbCreator?: string | null;
  fetchError?: { message: string } | null;
  updateError?: { message: string } | null;
}

function mockSupabase({
  userId = "user-a",
  dbCreator = "user-b",
  fetchError = null,
  updateError = null,
}: MockSupabaseOptions = {}) {
  const selectChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({
      data: dbCreator ? { creator: dbCreator } : null,
      error: fetchError,
    }),
  };

  const updateEq = vi.fn().mockResolvedValue({ error: updateError });
  const update = vi.fn().mockReturnValue({ eq: updateEq });

  const from = vi.fn(() => ({
    select: selectChain.select,
    eq: selectChain.eq,
    single: selectChain.single,
    update,
  }));

  const client = {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: userId ? { id: userId } : null },
      }),
    },
    from,
  };

  vi.mocked(createClient).mockReturnValue(client as never);
  return { client, from, selectChain, update, updateEq };
}

describe("discussion-service: updateDiscussion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns an error when data or data.id is missing", async () => {
    const { from } = mockSupabase({ userId: "user-a" });

    const resMissingData = await updateDiscussion(
      null as unknown as DiscussionInputData,
      [],
      [],
    );
    expect(resMissingData).toEqual({
      success: false,
      message: "Discussion new data is required.",
    });

    const resMissingId = await updateDiscussion(
      { id: "", creator: "user-a", files: [] } as unknown as DiscussionInputData,
      [],
      [],
    );
    expect(resMissingId).toEqual({
      success: false,
      message: "Discussion new data is required.",
    });

    expect(from).not.toHaveBeenCalled();
    expect(uploadFileToMinIO).not.toHaveBeenCalled();
    expect(deleteFromMinIO).not.toHaveBeenCalled();
  });

  it("rejects spoofed data.creator before any MinIO or DB update calls", async () => {
    const { selectChain, update } = mockSupabase({
      userId: "user-a",
      dbCreator: "user-b",
    });

    const newFile = new File(["hello"], "new.txt", { type: "text/plain" });
    const data = {
      id: "disc-1",
      creator: "user-a",
      files: ["discussions/disc-1/old.txt"],
    } as unknown as DiscussionInputData;

    const res = await updateDiscussion(data, [newFile], []);

    expect(res).toEqual({
      success: false,
      message: "You are not authorized.",
    });
    expect(selectChain.single).toHaveBeenCalledTimes(1);
    expect(uploadFileToMinIO).not.toHaveBeenCalled();
    expect(deleteFromMinIO).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects when fetching the discussion creator fails", async () => {
    const { update } = mockSupabase({
      userId: "user-a",
      dbCreator: "user-a",
      fetchError: { message: "Row not found" },
    });

    const data = {
      id: "disc-1",
      creator: "user-a",
      files: ["discussions/disc-1/old.txt"],
    } as unknown as DiscussionInputData;

    const res = await updateDiscussion(data, [], []);

    expect(res).toEqual({
      success: false,
      message: "You are not authorized.",
    });
    expect(uploadFileToMinIO).not.toHaveBeenCalled();
    expect(deleteFromMinIO).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("allows the authoritative DB owner to update files and discussion", async () => {
    const { update, updateEq } = mockSupabase({
      userId: "user-a",
      dbCreator: "user-a",
    });
    vi.mocked(uploadFileToMinIO).mockResolvedValue(undefined as never);
    vi.mocked(deleteFromMinIO).mockResolvedValue(undefined as never);

    const newFile = new File(["hello"], "new.txt", { type: "text/plain" });
    const data = {
      id: "disc-1",
      creator: "spoofed-value",
      files: ["discussions/disc-1/old.txt", "discussions/disc-1/keep.txt"],
    } as unknown as DiscussionInputData;

    const res = await updateDiscussion(data, [newFile], ["discussions/disc-1/keep.txt"]);

    expect(res).toEqual({
      success: true,
      message: "Changes saved successfully.",
    });
    expect(uploadFileToMinIO).toHaveBeenCalledWith(newFile, "discussions/disc-1/new.txt");
    expect(deleteFromMinIO).toHaveBeenCalledWith("discussions/disc-1/old.txt");
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "disc-1",
        creator: "user-a",
        files: ["discussions/disc-1/new.txt", "discussions/disc-1/keep.txt"],
      }),
    );
    expect(updateEq).toHaveBeenCalledWith("id", "disc-1");
  });
});
