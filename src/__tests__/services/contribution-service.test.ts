import { afterEach, expect, it, vi } from "vitest";
import { createContribution } from "@/src/lib/services/contribution-service";
import { ModerationLevel } from "@/src/types/enums";
import { uploadFileToMinIO } from "@/src/utils/minio/client";

vi.mock("@/src/utils/minio/client", () => ({ uploadFileToMinIO: vi.fn() }));
vi.mock("@/src/utils/supabase/client", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from: () => ({
      insert: () => ({ select: () => ({ single: async () => ({ data: null, error: new Error("stop here") }) }) }),
    }),
  }),
}));

afterEach(() => vi.useRealTimers());

it("gives every uploaded file its own path, even within the same millisecond", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const files = ["a", "b", "c"].map((name) => new File([name], `${name}.png`));

  await createContribution({ Photos: { files } }, "t1", ModerationLevel.NONE);

  const paths = vi.mocked(uploadFileToMinIO).mock.calls.map(([, path]) => path);
  expect(paths).toHaveLength(3);
  expect(new Set(paths).size).toBe(3);
});
