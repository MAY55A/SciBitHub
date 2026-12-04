"use client";

import JSZip from "jszip";
import { Button } from "../ui/button";
import Papa from "papaparse";
import saveAs from "file-saver";
import { useState } from "react";
import { useToast } from "@/src/hooks/use-toast";

function sanitizeFilename(name: string) {
  return (
    name
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
      .replace(/\.+$/g, "")
      .replace(/\s+/g, "_") || "export"
  );
}

function escapeCsvCell(value: unknown) {
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

async function getPresignedUrls(paths: string[]) {
  const urls = new Map<string, string>();
  const batchSize = 50;

  for (let i = 0; i < paths.length; i += batchSize) {
    const params = new URLSearchParams();
    for (const path of paths.slice(i, i + batchSize)) {
      params.append("paths", path);
    }

    const res = await fetch(
      `/api/get-files-with-metadata?${params.toString()}`,
    );
    if (!res.ok) {
      throw new Error(`Failed to fetch download URLs (${res.status})`);
    }

    const items: { path: string; preview: string }[] = await res.json();
    for (const item of items) {
      if (item?.path && item?.preview) {
        urls.set(item.path, item.preview);
      }
    }
  }

  return urls;
}

export function ExportData({
  task,
  data,
  files,
}: {
  task: string;
  data: Record<string, unknown>[];
  files?: Map<string, string>;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  async function exportTaskData() {
    setIsLoading(true);
    let failedFiles = 0;
    try {
      const zip = new JSZip();
      const safeTask = sanitizeFilename(task);

      const sanitizedData = data.map((row) => {
        const cleanRow: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(row)) {
          cleanRow[key] = escapeCsvCell(val);
        }
        return cleanRow;
      });

      const csv = Papa.unparse(sanitizedData);
      zip.file(`${safeTask}.csv`, csv);

      if (files && files.size > 0) {
        const folder = zip.folder(`files`);
        const entries = Array.from(files.entries());
        const presignedUrls = await getPresignedUrls(
          entries.map(([, filePath]) => filePath),
        );

        for (const [fileName, filePath] of entries) {
          const url = presignedUrls.get(filePath);
          if (!url) {
            failedFiles++;
            if (failedFiles > files.size / 10) {
              throw new Error(
                `${failedFiles} files failed to download. Please try again later.`,
              );
            }
            continue;
          }
          const response = await fetch(url);
          if (!response.ok) {
            failedFiles++;
            if (failedFiles > files.size / 10) {
              throw new Error(
                `${failedFiles} files failed to download. Please try again later.`,
              );
            }
            continue;
          }
          const blob = await response.blob();
          folder?.file(sanitizeFilename(fileName), blob);
        }
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      saveAs(zipBlob, `${safeTask}-results.zip`);
      toast({
        title: "Export successful",
        description: `Data for '${task}' has been exported successfully with ${failedFiles} missing files.`,
        variant: "default",
      });
    } catch (error) {
      console.log("Error exporting data:", error);
      toast({
        title: "Error exporting data",
        description: "There was an error exporting the data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button
      variant="outline"
      onClick={exportTaskData}
      key={task}
      disabled={isLoading || data.length < 5}
      title={`Download ${task} data`}
    >
      <span className="truncate overflow-hidden whitespace-nowrap">
        {isLoading ? "Exporting data..." : `Download '${task}' data`}
      </span>
    </Button>
  );
}
