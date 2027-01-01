import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/proxy-audio/route";

describe("GET /api/proxy-audio", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    process.env.MINIO_ENDPOINT = "http://localhost:9000";
    process.env.MINIO_BUCKET_NAME = "sci-bit-hub";
  });

  it("forwards the Range header to MinIO and preserves partial responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("partial-audio", {
        status: 206,
        headers: {
          "content-type": "audio/mpeg",
          "content-range": "bytes 0-10/100",
          "accept-ranges": "bytes",
        },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const req = new NextRequest(
      "http://localhost/api/proxy-audio?url=http%3A%2F%2Flocalhost%3A9000%2Fsci-bit-hub%2Fprojects%2F1%2Faudio.mp3",
      { headers: { range: "bytes=0-10" } }
    );

    const res = await GET(req);

    expect(res.status).toBe(206);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:9000/sci-bit-hub/projects/1/audio.mp3",
      { redirect: "error", headers: { Range: "bytes=0-10" } }
    );
    expect(res.headers.get("content-range")).toBe("bytes 0-10/100");
    expect(res.headers.get("accept-ranges")).toBe("bytes");
  });

  it("rejects URLs outside the configured MinIO bucket", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const req = new NextRequest(
      "http://localhost/api/proxy-audio?url=http%3A%2F%2Flocalhost%3A9000%2Fother-bucket%2Faudio.mp3"
    );

    const res = await GET(req);

    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
