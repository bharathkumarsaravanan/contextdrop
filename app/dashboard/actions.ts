"use server";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { DemoWorkspace } from "@/types/workspace";
import { authorizeWorkspaceMutation } from "@/lib/workspace-authorization";

export type DemoWorkspaceResult =
  | { success: true; data: DemoWorkspace }
  | { success: false; error: string };

function isDemoWorkspace(value: unknown, userId: string): value is DemoWorkspace {
    if (typeof value !== "object" || value === null) {
        return false;
    }

    const workspace = value as Record<string, unknown>;
    return (
        typeof workspace.id === "string" &&
        workspace.user_id === userId &&
        typeof workspace.name === "string" &&
        (typeof workspace.description === "string" || workspace.description === null) &&
        (typeof workspace.created_at === "string" || workspace.created_at === null) &&
        workspace.is_demo === true
    );
}

export async function getOrCreateDemoWorkspace(): Promise<DemoWorkspaceResult> {
    try {
        const supabase = await createClient();
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            if (authError) {
                console.error("Unable to authenticate demo workspace request:", authError);
            }
            return { success: false, error: "Please sign in to open the demo workspace." };
        }

        const { data, error } = await supabase.rpc("get_or_create_demo_workspace");

        if (error) {
            console.error("Unable to get or create demo workspace:", error);
            return {
                success: false,
                error: "Unable to load the demo workspace. Please try again.",
            };
        }

        const rpcResult: unknown = data;
        const workspace = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;

        if (!isDemoWorkspace(workspace, user.id)) {
            console.error("Demo workspace RPC returned an invalid workspace.");
            return {
                success: false,
                error: "Unable to load the demo workspace. Please try again.",
            };
        }

        revalidatePath("/dashboard");
        return { success: true, data: workspace };
    } catch (error) {
        console.error("Unexpected demo workspace error:", error);
        return {
            success: false,
            error: "Unable to load the demo workspace. Please try again.",
        };
    }
}

export async function createWorkspace(formData:FormData) {
    const supabase = await createClient();

    const {
        data: { user }
    } = await supabase.auth.getUser();

    if (!user) {
        return {
            error: "Unauthorized",
        };
    };

    const name = formData.get("name") as string;
    const description = formData.get("description") as string;

    if (!name.trim()) {
        return {
            error: "Workspace name is required!",
        };
    };

    const { error, data } = await supabase
      .from("workspaces")
      .insert({
        user_id: user.id,
        name,
        description,
        is_demo: false
      })
      .select()
      .single();

        
    if (error) {
        return {
            error: error.message,
        };
    };

    revalidatePath("/dashboard");

    return {
        success: true,
        data
    };
};

export async function deleteWorkspace(workspaceId:string) { 
    const authorization = await authorizeWorkspaceMutation(workspaceId);
    if (!authorization.ok) {
        return { error: authorization.error };
    }

    const { error } = await authorization.supabase
      .from("workspaces")
      .delete()
      .eq("id", workspaceId)
      .eq("user_id", authorization.userId);

    if (error) {
        return {
            error: error.message
        };
    };

    revalidatePath("/dashboard");

    return {
        success: true,
    };
};
