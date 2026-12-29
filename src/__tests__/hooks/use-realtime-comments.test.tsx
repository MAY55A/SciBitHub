import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useRealtimeComments } from "@/src/hooks/use-realtime-comments";

const { channel } = vi.hoisted(() => ({ channel: vi.fn() }));

vi.mock("@/src/utils/supabase/client", () => {
  const subscription = { on: () => subscription, subscribe: () => subscription };
  channel.mockReturnValue(subscription);
  return { createClient: () => ({ channel, removeChannel: () => {} }) };
});

it("uses a separate channel for the replies opened inside a comments list", () => {
  const discussion = { discussion: "d1" };
  const comment = { parent_comment: "c1" };

  renderHook(() => {
    useRealtimeComments(discussion, vi.fn(), vi.fn());
    useRealtimeComments(comment, vi.fn(), vi.fn());
  });

  const names = channel.mock.calls.map(([name]) => name);
  expect(names).toHaveLength(2);
  expect(names[0]).not.toBe(names[1]);
});
