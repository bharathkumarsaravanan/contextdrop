"use server";   
import { revalidatePath } from "next/cache";
import { authorizeWorkspaceMutation } from "@/lib/workspace-authorization";

export async function createMemoryBlock(
    workspaceId: string,
    formData: FormData
) {
    const authorization = await authorizeWorkspaceMutation(workspaceId);
    if (!authorization.ok) {
        return { error: authorization.error };
    }

    const title = formData.get("title") as string;
    const content = formData.get("content") as string;
    const category = formData.get("category") as string;
    const memoryType = formData.get("memory_type") as string;

    if (!title.trim()) {
        return {
            error: "Title is required"
        };
    };

    if (!content.trim()) {
        return {
            error: "Content is required"
        };
    };

    const { error } = await authorization.supabase
      .from("memory_blocks")
      .insert({
        workspace_id: workspaceId,
        title,
        content,
        category, 
        memory_type: memoryType
      });

    if (error) {
        return {
            error: error.message,
        };
    };

    revalidatePath(`/dashboard/workspaces/${workspaceId}`);

    return {
        success: true,
    };

}

export async function deleteMemory(workspaceId:string, memoryId:string) {
    const authorization = await authorizeWorkspaceMutation(workspaceId);
    if (!authorization.ok) {
        return { error: authorization.error };
    }

    const { error } = await authorization.supabase
      .from("memory_blocks")
      .delete()
      .eq("id", memoryId)
      .eq("workspace_id", workspaceId)

    if (error) {
        return {
            error: error.message
        };
    };

    revalidatePath(`/dashboard/workspaces/${workspaceId}`);

    return {
        success: true,
    };
};

export async function updateMemory(workspaceId:string, memoryId: string, formData: FormData) {
    const authorization = await authorizeWorkspaceMutation(workspaceId);
    if (!authorization.ok) {
        return { error: authorization.error };
    }

    const title = formData.get("title") as string;
    const content = formData.get("content") as string;
    const category = formData.get("category") as string;
    const memoryType = formData.get("memory_type") as string;

    if (!title.trim()) {
        return {
            error: "Title is required"
        };
    };

    if (!content.trim()) {
        return {
            error: "Content is required"
        };
    };

    const { error } = await authorization.supabase
      .from("memory_blocks")
      .update({
        title: title,
        category: category,
        content: content,
        memory_type: memoryType
      })
      .eq("id", memoryId)
      .eq("workspace_id", workspaceId);

    if (error) {
        return {
            error: error.message,
        };
    }

    revalidatePath(
        `/dashboard/workspaces/${workspaceId}`
    );

    return {
        success: true,
    };
}
