import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateTasks } from "@/src/lib/services/project-service";
import { uploadFileToMinIO } from "@/src/utils/minio/client";
import { TaskInputData } from "@/src/types/project-form-data";
import { FieldType, TaskType } from "@/src/types/enums";

vi.mock("@/src/utils/minio/client", () => ({
  uploadFileToMinIO: vi.fn(),
  deleteFromMinIO: vi.fn(),
}));

function createMockSupabase(updateError: { message: string } | null = null) {
  const eq = vi.fn().mockResolvedValue({ error: updateError });
  const update = vi.fn().mockReturnValue({ eq });

  const client = {
    from: vi.fn(() => ({ update })),
  };

  return { client, update, eq };
}

const existingTask: TaskInputData & { id: string; datasetPath?: string } = {
  id: "task-1",
  title: "Label Audio Samples",
  description: "Listen to each clip and select the matching label.",
  tutorial: "Play the clip and choose the closest category.",
  type: TaskType.DATALABELLING,
  targetCount: 10,
  datasetPath: "projects/proj-1/task-task-1/dataset",
  fields: [{ label: "Label", type: FieldType.TEXT, required: true }],
};

describe("updateTasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns failure when a task dataset upload to MinIO fails", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { client, update } = createMockSupabase();
    vi.mocked(uploadFileToMinIO).mockRejectedValueOnce(new Error("MinIO down"));

    const file = new File(["data"], "sample.csv", { type: "text/csv" });
    const result = await updateTasks(
      client as never,
      { tasks: [existingTask] },
      { id: "proj-1", tasks: [existingTask] },
      { 0: [file] }
    );

    expect(result).toEqual({
      success: false,
      message: 'Failed to upload task "Label Audio Samples" dataset',
    });
    expect(update).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  it("returns failure when updating a task in Supabase fails", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { client, update, eq } = createMockSupabase({ message: "DB error" });

    const updatedTask = { ...existingTask, title: "Updated Title" };
    const result = await updateTasks(
      client as never,
      { tasks: [updatedTask] },
      { id: "proj-1", tasks: [existingTask] },
      {}
    );

    expect(update).toHaveBeenCalledTimes(1);
    expect(eq).toHaveBeenCalledWith("id", "task-1");
    expect(result).toEqual({
      success: false,
      message: "Failed to update tasks",
    });
    consoleErrorSpy.mockRestore();
  });

  it("awaits upload and DB update and returns success when everything succeeds", async () => {
    const { client, update, eq } = createMockSupabase();
    vi.mocked(uploadFileToMinIO).mockResolvedValueOnce(undefined);

    const file = new File(["data"], "sample.csv", { type: "text/csv" });
    const result = await updateTasks(
      client as never,
      { tasks: [existingTask] },
      { id: "proj-1", tasks: [existingTask] },
      { 0: [file] }
    );

    expect(uploadFileToMinIO).toHaveBeenCalledWith(
      file,
      "projects/proj-1/task-task-1/dataset/0-sample.csv"
    );
    expect(update).toHaveBeenCalledTimes(1);
    expect(eq).toHaveBeenCalledWith("id", "task-1");
    expect(result).toEqual({
      success: true,
      message: "Tasks updated successfully!",
    });
  });
});
