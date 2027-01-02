import { describe, expect, it, vi } from "vitest";
import { insertTasks } from "@/src/lib/services/project-service";
import { uploadFileToMinIO } from "@/src/utils/minio/client";
import { TaskInputData } from "@/src/types/project-form-data";
import { FieldType, TaskType } from "@/src/types/enums";

vi.mock("@/src/utils/minio/client", () => ({
    uploadFileToMinIO: vi.fn(),
    deleteFromMinIO: vi.fn(),
}));

const sampleTask: TaskInputData = {
    title: "Label Audio Samples",
    description: "Listen to each clip and select the matching label.",
    tutorial: "Play the clip and choose the closest category.",
    type: TaskType.DATALABELLING,
    targetCount: 10,
    fields: [{ label: "Label", type: FieldType.TEXT, required: true }],
};

describe("insertTasks dataset paths", () => {
    it("updates each task with its own dataset path", async () => {
        const updateCalls: Array<{ values: unknown; column: string; ids: string[] }> = [];
        const insertedIds = [{ id: "task-1" }, { id: "task-2" }];
        const client = {
            from: vi.fn(() => ({
                insert: vi.fn(() => ({
                    select: vi.fn().mockResolvedValue({ data: insertedIds, error: null }),
                })),
                update: vi.fn((values: unknown) => ({
                    in: vi.fn((column: string, ids: string[]) => {
                        updateCalls.push({ values, column, ids });
                        return Promise.resolve({ error: null });
                    }),
                })),
            })),
        };
        const files = [
            new File(["first dataset"], "first.csv", { type: "text/csv" }),
            new File(["second dataset"], "second.csv", { type: "text/csv" }),
        ];
        vi.mocked(uploadFileToMinIO).mockResolvedValue(undefined);

        const result = await insertTasks(
            client as never,
            [sampleTask, { ...sampleTask, title: "Classify Audio Samples" }],
            "project-1",
            { 0: [files[0]], 1: [files[1]] }
        );

        expect(result).toEqual({ success: true, message: "Tasks created successfully!" });
        expect(updateCalls).toEqual([
            {
                values: { data_source: "projects/project-1/task-task-1/dataset" },
                column: "id",
                ids: ["task-1"],
            },
            {
                values: { data_source: "projects/project-1/task-task-2/dataset" },
                column: "id",
                ids: ["task-2"],
            },
        ]);
        expect(uploadFileToMinIO).toHaveBeenNthCalledWith(
            1,
            files[0],
            "projects/project-1/task-task-1/dataset/0-first.csv"
        );
        expect(uploadFileToMinIO).toHaveBeenNthCalledWith(
            2,
            files[1],
            "projects/project-1/task-task-2/dataset/0-second.csv"
        );
    });
});
