"use server";
import { authorizeGeneratedContextMutation } from "@/lib/workspace-authorization";

export async function handleShareContext(contextId: string) {
    const authorization = await authorizeGeneratedContextMutation(contextId);
    if (!authorization.ok) {
        return { success: false, error: authorization.error };
    }

    if (authorization.context.share_id) {
        return {
            success: true,
            url: `${process.env.NEXT_PUBLIC_BASE_URL}/shared/${authorization.context.share_id}`,
        }
    }

    const shareId = crypto.randomUUID() 
    const { error: shareError } = await authorization.supabase
        .from("generated_contexts")
        .update({"share_id": shareId})
        .eq("id", authorization.context.id)
        .eq("workspace_id", authorization.workspace.id)

    if (shareError) {
        console.error("Error generating share ID:", shareError);
        return {
            success: false,
            error: shareError.message,
        }
    }

    return {
        success: true,
        url: `${process.env.NEXT_PUBLIC_BASE_URL}/shared/${shareId}`,
    }
    
}
