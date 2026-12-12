"use server";

import { revalidatePath } from "next/cache";
import { authorizeGeneratedContextMutation } from "@/lib/workspace-authorization";

export async function deleteGeneratedContext(workspaceId:string, contextId:string) {
    const authorization = await authorizeGeneratedContextMutation(contextId);
    if (!authorization.ok) {
        return { success: false, error: authorization.error };
    }

    const { error } = await authorization.supabase
      .from("generated_contexts")
      .delete()
      .eq("id", contextId)
      .eq("workspace_id", authorization.workspace.id);

    if (error) {
        return {
            success: false,
            error: error.message
        };
    };

    revalidatePath(`/dashboard/workspaces/${authorization.workspace.id}`)
    return {
        success: true
    }
}
