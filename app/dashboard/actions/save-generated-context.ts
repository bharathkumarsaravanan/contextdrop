"use server";
import { authorizeWorkspaceMutation } from "@/lib/workspace-authorization";

export async function saveGeneratedContext(
    workspaceId: string,
    content: string,
) {
    const authorization = await authorizeWorkspaceMutation(workspaceId);
    if (!authorization.ok) {
        return { success: false, error: authorization.error };
    }

    const {error} = await authorization.supabase
      .from("generated_contexts")
      .insert({
        workspace_id: workspaceId,
        name: `Context ${new Date().toLocaleString()}`,
        content
      });

    if (error) {
        return {
            success: false,
            error: error.message
        }
    }

    return {
        success: true
    }
}
