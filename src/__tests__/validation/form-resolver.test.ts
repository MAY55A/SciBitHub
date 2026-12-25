import { zodResolver } from "@hookform/resolvers/zod";
import { describe, expect, it } from "vitest";
import { visualizationInputDataSchema } from "@/src/types/data-visualization-form-data";
import { discussionInputDataSchema } from "@/src/types/discussion-form-data";
import { fieldInputDataSchema, projectInputDataSchema, taskInputDataSchema } from "@/src/types/project-form-data";
import { FieldType } from "@/src/types/enums";
import { reportInputDataSchema } from "@/src/types/report-form-data";
import { basicUserInputDataSchema, userInputDataSchema } from "@/src/types/user-form-data";

const options = { fields: {}, shouldUseNativeValidation: false };

describe("form validation through zodResolver", () => {
  it("returns field errors for invalid input instead of throwing", async () => {
    const resolver = zodResolver(userInputDataSchema.pick({ email: true, password: true }));
    const { errors } = await resolver({ email: "user@example.com", password: "abc" }, undefined, options);

    expect(errors.password?.message).toBe("Password must contain at least 8 characters");
  });

  it.each([
    ["user role", basicUserInputDataSchema, "role", "Role is required"],
    ["field type", fieldInputDataSchema, "type", "Required"],
    ["task type", taskInputDataSchema, "type", "Required"],
    ["project domain", projectInputDataSchema, "domain", "Please select a domain"],
    ["discussion category", discussionInputDataSchema, "category", "Please select a category"],
    ["report reason", reportInputDataSchema, "reason", "Please select the reason for this report"],
    ["visualization type", visualizationInputDataSchema, "type", "Visualization type is required"],
  ])("shows the custom message when the %s is not selected", (_name, schema, field, message) => {
    const result = schema.safeParse({ [field]: "" });
    const issue = result.error?.issues.find(({ path }) => path[0] === field);

    expect(issue?.message).toBe(message);
  });

  it("keeps the params of a task field", () => {
    const params = { options: ["Star", "Galaxy"] };
    const field = fieldInputDataSchema.parse({ label: "Object", type: FieldType.SELECT, required: true, params });

    expect(field.params).toEqual(params);
  });
});
