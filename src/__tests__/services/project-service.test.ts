import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateProject } from "@/src/lib/services/project-service";
import { ProjectInputData } from "@/src/types/project-form-data";

const mockCreateClient = vi.hoisted(() => vi.fn());

vi.mock("@/src/utils/supabase/client", () => ({ createClient: mockCreateClient }));
vi.mock("@/src/utils/minio/client", () => ({ uploadFileToMinIO: vi.fn(), deleteFromMinIO: vi.fn() }));

type RequestRow = { project_id: string; user_id: string };

const participant = (id: string) => ({ id, username: id, profile_picture: null });

describe("updateProject", () => {
  let requests: RequestRow[];

  beforeEach(() => {
    requests = [
      { project_id: "project-a", user_id: "ana" },
      { project_id: "project-b", user_id: "ana" },
      { project_id: "project-b", user_id: "ben" },
    ];

    // Deletes the rows that match every filter, like the real query does
    const deleteRequests = () => {
      const filters: ((row: RequestRow) => boolean)[] = [];
      const query = {
        eq: (column: keyof RequestRow, value: string) => {
          filters.push((row) => row[column] === value);
          return query;
        },
        in: (column: keyof RequestRow, values: string[]) => {
          filters.push((row) => values.includes(row[column]));
          return query;
        },
        then: (resolve: (result: { error: null }) => void) => {
          requests = requests.filter((row) => !filters.every((matches) => matches(row)));
          resolve({ error: null });
        },
      };
      return query;
    };

    mockCreateClient.mockReturnValue({
      auth: { getUser: async () => ({ data: { user: { id: "researcher" } } }) },
      from: (table: string) =>
        table === "participation_requests"
          ? { delete: deleteRequests }
          : { update: () => ({ eq: async () => ({ error: null }) }) },
    });
  });

  it("only removes a contributor's invitation from the edited project", async () => {
    const project = { id: "project-b", creator: "researcher", status: "draft", tasks: [] } as Partial<ProjectInputData>;

    const result = await updateProject(
      { ...project, participants: [participant("ana"), participant("ben")] },
      { ...project, participants: [participant("ben")] },
      {}
    );

    expect(result.success).toBe(true);
    expect(requests).toEqual([
      { project_id: "project-a", user_id: "ana" },
      { project_id: "project-b", user_id: "ben" },
    ]);
  });
});
