import { NextRequest, NextResponse } from "next/server";

const ALLOWED_RESPONSE_HEADERS = [
    "content-type",
    "content-length",
    "accept-ranges",
    "content-range",
    "cache-control",
];

function isAllowedMinioAudioUrl(rawUrl: string): URL | null {
    let parsed: URL;
    let minioEndpoint: URL;
    let decodedPath: string;

    try {
        parsed = new URL(rawUrl);
        minioEndpoint = new URL(process.env.MINIO_ENDPOINT ?? "http://localhost:9000");
        decodedPath = decodeURIComponent(parsed.pathname);
    } catch {
        return null;
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
    }

    if (parsed.username || parsed.password || parsed.origin !== minioEndpoint.origin) {
        return null;
    }

    const bucketName = process.env.MINIO_BUCKET_NAME ?? "sci-bit-hub";
    const expectedPrefix = `/${bucketName}/`;

    if (
        !parsed.pathname.startsWith(expectedPrefix) ||
        parsed.pathname.length <= expectedPrefix.length ||
        decodedPath.split("/").includes("..")
    ) {
        return null;
    }

    return parsed;
}

export async function GET(request: NextRequest) {
    const rawUrl = request.nextUrl.searchParams.get("url");
    if (!rawUrl) {
        return NextResponse.json({ error: "Missing url param" }, { status: 400 });
    }

    const targetUrl = isAllowedMinioAudioUrl(rawUrl);
    if (!targetUrl) {
        return NextResponse.json({ error: "Invalid or unauthorized audio URL" }, { status: 400 });
    }

    try {
        const forwardHeaders: HeadersInit = {};
        const range = request.headers.get("range");
        if (range) {
            forwardHeaders.Range = range;
        }

        const res = await fetch(targetUrl.toString(), { redirect: "error", headers: forwardHeaders });

        if (!res.ok) {
            return NextResponse.json({ error: "Failed to fetch audio" }, { status: res.status });
        }

        const headers = new Headers();
        for (const headerName of ALLOWED_RESPONSE_HEADERS) {
            const value = res.headers.get(headerName);
            if (value) {
                headers.set(headerName, value);
            }
        }

        return new NextResponse(res.body, {
            status: res.status,
            headers,
        });
    } catch (error) {
        console.error("Error proxying audio:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
