import { getFileWithMetadata } from "@/src/utils/minio/client";
import { createClient } from "@/src/utils/supabase/server";
import { NextResponse } from "next/server";

const MAX_PATHS_PER_REQUEST = 50;

function isValidObjectKey(key: string): boolean {
    if (!key || key.trim() !== key) {
        return false;
    }
    if (key.startsWith("/") || key.endsWith("/") || key.includes("\\")) {
        return false;
    }
    const segments = key.split("/");
    return segments.every((segment) => segment.length > 0 && segment !== "." && segment !== "..");
}

export async function GET(req: Request) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const paths = searchParams.getAll("paths");

    if (!paths.length) {
        return NextResponse.json([], { status: 200 });
    }

    if (paths.length > MAX_PATHS_PER_REQUEST) {
        return NextResponse.json(
            { error: `A maximum of ${MAX_PATHS_PER_REQUEST} paths is allowed per request` },
            { status: 400 }
        );
    }

    if (!paths.every(isValidObjectKey)) {
        return NextResponse.json(
            { error: "Invalid object path provided" },
            { status: 400 }
        );
    }

    const results = await Promise.all(
        paths.map(async (path) => {
            try {
                return await getFileWithMetadata(path);
            } catch {
                return null;
            }
        })
    );

    return NextResponse.json(results.filter(Boolean));
}
