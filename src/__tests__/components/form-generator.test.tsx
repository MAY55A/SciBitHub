import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FormGenerator } from "@/src/components/tasks/form-generator";
import { FieldType } from "@/src/types/enums";

const fields = ["Question 1", "Question 2"].map((label) => ({
  label,
  type: FieldType.SELECT,
  required: true,
  params: { options: ["Yes", "No"] },
})) as any;

function Survey() {
  const [formData, setFormData] = useState<{ [key: string]: any }>({});
  return (
    <FormGenerator fields={fields} formData={formData} setFormData={setFormData} handleSubmit={() => {}}>
      <output>{JSON.stringify(formData)}</output>
    </FormGenerator>
  );
}

it("only changes the question that was clicked when questions share an option", () => {
  render(<Survey />);

  fireEvent.click(screen.getAllByText("Yes")[0]);
  fireEvent.click(screen.getAllByText("No")[1]);

  expect(JSON.parse(screen.getByRole("status").textContent!)).toEqual({
    "Question 1": { value: "Yes" },
    "Question 2": { value: "No" },
  });
});
