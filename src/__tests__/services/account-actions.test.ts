import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateProfilePicture } from "@/src/lib/actions/account-actions";
import { createClient } from "@/src/utils/supabase/server";

vi.mock("@/src/utils/supabase/server", () => ({
  createClient: vi.fn(),
}));

interface MockSupabaseOptions {
  storageError?: { message: string } | null;
  profileError?: { message: string } | null;
}

function mockSupabase({ storageError = null, profileError = null }: MockSupabaseOptions = {}) {
  const upload = vi.fn().mockResolvedValue({ data: {}, error: storageError });
  const getPublicUrl = vi.fn().mockReturnValue({
    data: { publicUrl: "https://example.supabase.co/storage/v1/object/public/avatars/user-1" },
  });
  const storageBucket = { upload, getPublicUrl };
  const profileUpdate = vi.fn().mockReturnThis();
  const profileEq = vi.fn().mockResolvedValue({ error: profileError });
  const profileQuery = { update: profileUpdate, eq: profileEq };
  const client = {
    storage: {
      from: vi.fn().mockReturnValue(storageBucket),
    },
    from: vi.fn().mockReturnValue(profileQuery),
  };

  vi.mocked(createClient).mockResolvedValue(client as never);

  return { client, upload, getPublicUrl, profileUpdate, profileEq };
}

describe("updateProfilePicture", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates the first avatar and saves its cache-busted public URL", async () => {
    const { upload, getPublicUrl, profileUpdate, profileEq } = mockSupabase();
    const file = new File(["avatar"], "avatar.png", { type: "image/png" });

    await expect(updateProfilePicture("user-1", file)).resolves.toEqual({
      success: true,
      message: "Profile picture updated successfully.",
    });

    expect(upload).toHaveBeenCalledWith("user-1", file, { upsert: true });
    expect(getPublicUrl).toHaveBeenCalledWith("user-1");
    expect(profileUpdate).toHaveBeenCalledWith({
      profile_picture: expect.stringMatching(
        /^https:\/\/example\.supabase\.co\/storage\/v1\/object\/public\/avatars\/user-1\?v=\d+$/
      ),
    });
    expect(profileEq).toHaveBeenCalledWith("id", "user-1");
  });

  it("replaces an existing avatar at the same user path", async () => {
    const { upload, getPublicUrl } = mockSupabase();
    const file = new File(["replacement"], "avatar-new.png", { type: "image/png" });

    await updateProfilePicture("user-1", file);

    expect(upload).toHaveBeenCalledWith("user-1", file, { upsert: true });
    expect(getPublicUrl).toHaveBeenCalledWith("user-1");
  });

  it("does not update the profile URL when the storage upload fails", async () => {
    const { upload, profileUpdate } = mockSupabase({
      storageError: { message: "Storage upload failed" },
    });
    const file = new File(["avatar"], "avatar.png", { type: "image/png" });

    await expect(updateProfilePicture("user-1", file)).resolves.toEqual({
      success: false,
      message: "Storage upload failed",
    });

    expect(upload).toHaveBeenCalledWith("user-1", file, { upsert: true });
    expect(profileUpdate).not.toHaveBeenCalled();
  });
});
