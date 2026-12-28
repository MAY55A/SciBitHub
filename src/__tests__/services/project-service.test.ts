import { beforeEach, describe, expect, it, vi } from "vitest";
import { insertTasks } from "@/src/lib/services/project-service";
import { uploadFileToMinIO } from "@/src/utils/minio/client";
import { TaskInputData } from "@/src/types/project-form-data";
import { FieldType, TaskType } from "@/src/types/enums";

vi.mock("@/src/utils/minio/client", () => ({
  uploadFileToMinIO: vi.fn(),
  deleteFromMinIO: vi.fn(),
}));

function createMockSupabase(insertedIds: { id: string }[]) {
  const select = vi.fn().mockResolvedValue({ data: insertedIds, error: null });
  const insert = vi.fn().mockReturnValue({ select });
  const match = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn().mockReturnValue({ match });

  const client = {
    from: vi.fn(() => ({ insert, update })),
  };

  return { client, insert, update, match };
}

const sampleTask: TaskInputData = {
  title: "Label Audio Samples",
  description: "Listen to each clip and select the matching label.",
  tutorial: "Play the clip and choose the closest category.",
  type: TaskType.DATALABELLING,
  targetCount: 10,
  fields: [{ label: "Label", type: FieldType.TEXT, required: true }],
};

describe("insertTasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns failure when a task dataset upload to MinIO fails", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { client, update } = createMockSupabase([{ id: "task-1" }]);
    vi.mocked(uploadFileToMinIO).mockRejectedValueOnce(new Error("MinIO down"));

    const file = new File(["data"], "sample.csv", { type: "text/csv" });
    const result = await insertTasks(
      client as never,
      [sampleTask],
      "proj-1",
      { 0: [file] }
    );

    expect(result).toEqual({
      success: false,
      message: "Failed to upload dataset for task(s): 1",
    });
    expect(update).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  it("returns success when all task dataset uploads succeed", async () => {
    const { client, update, match } = createMockSupabase([{ id: "task-1" }]);
    vi.mocked(uploadFileToMinIO).mockResolvedValueOnce(undefined);

    const file = new File(["data"], "sample.csv", { type: "text/csv" });
    const result = await insertTasks(
      client as never,
      [sampleTask],
      "proj-1",
      { 0: [file] }
    );

    expect(uploadFileToMinIO).toHaveBeenCalledWith(
      file,
      "projects/proj-1/task-task-1/dataset/0-sample.csv"
    );
    expect(update).toHaveBeenCalledWith([
      { id: "task-1", data_source: "projects/proj-1/task-task-1/dataset" },
    ]);
    expect(match).toHaveBeenCalledWith({ id: ["task-1"] });
    expect(result).toEqual({
      success: true,
      message: "Tasks created successfully!",
    });
  });
});
