import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TaskFieldSetup from "@/src/components/project-creation/task-field-setup";
import { FieldType } from "@/src/types/enums";

// Needed by the dialog, not available in jsdom
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const saveWithOptions = (options: string) => {
  const onSubmit = vi.fn();
  render(
    <TaskFieldSetup
      className=""
      triggerText="Add"
      title="Add Field"
      data={{ label: "Season", type: FieldType.SELECT, required: true } as any}
      onSubmit={onSubmit}
    />
  );
  fireEvent.click(screen.getByText("Add"));
  fireEvent.change(screen.getByPlaceholderText("Enter comma-separated options"), { target: { value: options } });
  fireEvent.click(screen.getByText("Save changes"));
  return onSubmit;
};

describe("multiple choice options", () => {
  it.each([
    ["Winter", "Select field must have at least two options"],
    ["Winter, ,", "Select field must have at least two options"],
    ["Winter, Winter", "Each option must be unique"],
  ])("rejects %j", async (options, message) => {
    const onSubmit = saveWithOptions(options);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("saves valid options without the empty ones", async () => {
    const onSubmit = saveWithOptions("Winter, Summer,");

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].params.options).toEqual(["Winter", "Summer"]);
  });
});
