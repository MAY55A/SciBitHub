import { beforeEach, describe, expect, it, vi } from "vitest";
import { headers } from "next/headers";
import { updateEmail } from "@/src/lib/actions/account-actions";
import { createClient } from "@/src/utils/supabase/server";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@/src/utils/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/src/utils/supabase/admin", () => ({ createAdminClient: vi.fn() }));

function mockSupabase(error: { message: string } | null = null) {
  const updateUser = vi.fn().mockResolvedValue({ error });
  const client = { auth: { updateUser } };
  vi.mocked(createClient).mockResolvedValue(client as never);
  return updateUser;
}

function setRequestOrigin(origin: string) {
  vi.mocked(headers).mockResolvedValue(new Headers({ origin }) as never);
}

describe("updateEmail redirect URL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the deployed request origin for the email confirmation callback", async () => {
    const updateUser = mockSupabase();
    setRequestOrigin("https://scibithub.example");

    await expect(updateEmail("new@example.com")).resolves.toEqual({
      success: true,
      message: "Please check your inbox to confirm the change.",
    });

    expect(updateUser).toHaveBeenCalledWith(
      { email: "new@example.com" },
      { emailRedirectTo: "https://scibithub.example/auth/callback" }
    );
  });

  it("keeps the localhost callback URL in local development", async () => {
    const updateUser = mockSupabase();
    setRequestOrigin("http://localhost:3000");

    await updateEmail("new@example.com");

    expect(updateUser).toHaveBeenCalledWith(
      { email: "new@example.com" },
      { emailRedirectTo: "http://localhost:3000/auth/callback" }
    );
  });

  it("preserves empty-email validation and Supabase error feedback", async () => {
    const updateUser = mockSupabase({ message: "Email already registered" });
    setRequestOrigin("http://localhost:3000");

    await expect(updateEmail("")).resolves.toEqual({
      success: false,
      message: "New email required.",
    });
    expect(updateUser).not.toHaveBeenCalled();

    await expect(updateEmail("existing@example.com")).resolves.toEqual({
      success: false,
      message: "Email already registered",
    });
  });
});
