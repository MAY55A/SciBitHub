import { ModerationLevel, ValidationStatus } from "@/src/types/enums";
import { Contribution } from "@/src/types/models";
import { deleteFromMinIO, uploadFileToMinIO } from "@/src/utils/minio/client";
import { createClient } from "@/src/utils/supabase/client";

export const createContribution = async (data: any, taskId: string, moderation: ModerationLevel) => {
    const supabase = createClient();
    const user = await supabase.auth.getUser();

    if (!user.data.user) {
        return { success: false, message: "You are not authenticated." };
    }

    if (!data) {
        return { success: false, message: "Contribution data is required." };
    }

    const userId = user.data.user.id;
    const contributionDir = `contributions/task-${taskId}`;
    const uploadedFilePaths: string[] = [];

    const cleanupUploadedFiles = async () => {
        const results = await Promise.allSettled(
            uploadedFilePaths.map((filePath) => deleteFromMinIO(filePath, false, true))
        );
        const cleanupErrors = results.flatMap((result) =>
            result.status === "rejected" ? [result.reason] : []
        );

        if (cleanupErrors.length > 0) {
            console.error("Error cleaning up contribution uploads:", cleanupErrors);
        }

        return cleanupErrors;
    };

    const appendCleanupErrors = (message: string, cleanupErrors: unknown[]) => {
        if (cleanupErrors.length === 0) return message;
        const details = cleanupErrors.map((error) =>
            error instanceof Error ? error.message : String(error)
        ).join("; ");
        return `${message}. Cleanup also failed: ${details}`;
    };

    // Function to handle file uploads
    const uploadFile = async (file: File) => {
        const filePath = `${contributionDir}/${Date.now()}-${userId}`;
        try {
            await uploadFileToMinIO(file, filePath);
            uploadedFilePaths.push(filePath);
            return filePath;
        } catch (error) {
            console.error("Error uploading file:", error);
            throw new Error(`Failed to upload file: ${file.name}`);
        }
    };

    // Process data fields, replacing files with storage paths
    const processedData = { ...data };
    for (const key in data) {
        if (data[key].files) {
            const fileArray = Array.from(data[key].files as FileList);
            const results = await Promise.allSettled(fileArray.map(uploadFile));
            const failedUpload = results.find((result) => result.status === "rejected");
            if (failedUpload?.status === "rejected") {
                const originalError = failedUpload.reason;
                const cleanupErrors = await cleanupUploadedFiles();
                const originalMessage = originalError instanceof Error
                    ? originalError.message
                    : "Failed to upload contribution file";
                throw new Error(appendCleanupErrors(originalMessage, cleanupErrors));
            }
            processedData[key].files = results.map((result) =>
                result.status === "fulfilled" ? result.value : ""
            );
        }
    }

    // Create contribution object
    const contributionData = {
        task: taskId,
        user: userId,
        data: processedData,
        status: moderation === ModerationLevel.NONE ? ValidationStatus.APPROVED : ValidationStatus.PENDING,
    };

    // Insert into Supabase
    let insertResult;
    try {
        insertResult = await supabase.from("contributions").insert(contributionData).select("id, task:tasks(project:projects(creator))").single();
    } catch (error) {
        const cleanupErrors = await cleanupUploadedFiles();
        const originalMessage = error instanceof Error ? error.message : "Failed to save contribution";
        return {
            success: false,
            message: appendCleanupErrors(originalMessage, cleanupErrors),
        };
    }

    const { error, data: inserted } = insertResult;
    if (error) {
        console.error("Database error:", error.message);
        const cleanupErrors = await cleanupUploadedFiles();
        return {
            success: false,
            message: appendCleanupErrors("Failed to save contribution", cleanupErrors),
        };
    }
    const contribution = inserted as unknown as Contribution;
    if (contribution.task.project.creator){
        const notification = {
            recipient_id: contribution.task.project.creator,
            message_template: `{user.username} submitted a new contribution to {task.title} .`,
            task_id: taskId,
            user_id: userId,
            action_url: `/contributions/${contribution.id}`,
        };

        const { error: notifError } = await supabase.from("notifications").insert(notification);
        if (notifError) {
            console.log("Database notification error:", notifError.message);
        }
    }

    return { success: true, message: "Contribution saved successfully" };
};


export const hasUserContributed = async (userId: string, taskId: string): Promise<boolean> => {
    const supabase = createClient();
    const { data, error } = await supabase
        .from('contributions')
        .select('id')
        .eq('user', userId)
        .eq('task', taskId)
        .maybeSingle();

    if (error) {
        console.error("Error fetching contribution:", error);
        return false;
    }

    return !!data;
};
