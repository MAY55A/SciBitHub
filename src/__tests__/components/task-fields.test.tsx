import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskFields } from "@/src/components/tasks/task-fields";
import { createContribution, hasUserContributed } from "@/src/lib/services/contribution-service";
import { useAuth } from "@/src/contexts/AuthContext";
import { useToast } from "@/src/hooks/use-toast";
import { TaskType, ModerationLevel } from "@/src/types/enums";

vi.mock("@/src/lib/services/contribution-service", () => ({
  createContribution: vi.fn(),
  hasUserContributed: vi.fn(),
}));
vi.mock("@/src/contexts/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/src/hooks/use-toast", () => ({ useToast: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/tasks/task-1" }));
vi.mock("@/src/utils/minio/client", () => ({ getRandomFile: vi.fn() }));
vi.mock("@/src/components/tasks/form-generator", () => ({
  FormGenerator: ({ handleSubmit, children }: { handleSubmit: (event: React.FormEvent<HTMLFormElement>) => void; children: React.ReactNode }) => (
    <form onSubmit={handleSubmit}>{children}</form>
  ),
}));
vi.mock("@/src/components/ui/checkbox", () => ({
  Checkbox: ({ onCheckedChange, id }: { onCheckedChange: (checked: boolean) => void; id: string }) => (
    <input type="checkbox" id={id} onChange={(event) => onCheckedChange(event.target.checked)} />
  ),
}));

describe("TaskFields submission loading state", () => {
  const toast = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ user: { id: "user-1", role: "contributor" } } as never);
    vi.mocked(useToast).mockReturnValue({ toast } as never);
    vi.mocked(hasUserContributed).mockResolvedValue(false);
  });

  it("resets loading and reports an upload error when submission throws", async () => {
    let rejectSubmission!: (error: Error) => void;
    vi.mocked(createContribution).mockReturnValue(new Promise((_, reject) => { rejectSubmission = reject; }) as never);
    const task = {
      id: "task-1",
      type: TaskType.SURVEY,
      fields: [],
      project: { moderation_level: ModerationLevel.STRICT },
    } as never;

    render(<TaskFields task={task} />);
    const submit = screen.getByRole("button", { name: "Submit" });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.submit(submit.closest("form")!);

    expect(await screen.findByRole("button", { name: "Submitting..." })).toBeDisabled();
    rejectSubmission(new Error("Failed to upload file: data.csv"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled());
    expect(toast).toHaveBeenCalledWith({
      description: "Failed to upload file: data.csv",
      variant: "destructive",
    });
  });
});
