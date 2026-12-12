import "server-only";

import { createClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

type WorkspaceAccess = {
  ok: true;
  supabase: ServerSupabaseClient;
  userId: string;
  workspace: {
    id: string;
    user_id: string;
    is_demo: boolean | null;
  };
};

type FailedAccess = { ok: false; error: string };

export type WorkspaceMutationAuthorization = WorkspaceAccess | FailedAccess;

export type GeneratedContextMutationAuthorization =
  | (WorkspaceAccess & {
      context: { id: string; workspace_id: string; share_id: string | null };
    })
  | FailedAccess;

export const DEMO_WORKSPACE_READ_ONLY_ERROR =
  "Demo workspaces are read-only. Switch to a personal workspace to make changes.";

async function resolveOwnedWorkspace(
  supabase: ServerSupabaseClient,
  userId: string,
  workspaceId: string,
): Promise<WorkspaceMutationAuthorization> {
  const { data: workspace, error } = await supabase
    .from("workspaces")
    .select("id, user_id, is_demo")
    .eq("id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Unable to verify workspace access:", error);
    return { ok: false, error: "Unable to verify workspace access. Please try again." };
  }

  if (!workspace) {
    return { ok: false, error: "Workspace not found." };
  }

  if (workspace.is_demo === true) {
    return { ok: false, error: DEMO_WORKSPACE_READ_ONLY_ERROR };
  }

  return { ok: true, supabase, userId, workspace };
}

export async function authorizeWorkspaceMutation(
  workspaceId: string,
): Promise<WorkspaceMutationAuthorization> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Unauthorized." };
  }

  return resolveOwnedWorkspace(supabase, user.id, workspaceId);
}

export async function authorizeGeneratedContextMutation(
  contextId: string,
): Promise<GeneratedContextMutationAuthorization> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Unauthorized." };
  }

  const { data: context, error: contextError } = await supabase
    .from("generated_contexts")
    .select("id, workspace_id, share_id")
    .eq("id", contextId)
    .maybeSingle();

  if (contextError) {
    console.error("Unable to resolve generated context workspace:", contextError);
    return { ok: false, error: "Unable to verify context access. Please try again." };
  }

  if (!context) {
    return { ok: false, error: "Context not found." };
  }

  const workspaceAccess = await resolveOwnedWorkspace(
    supabase,
    user.id,
    context.workspace_id,
  );

  if (!workspaceAccess.ok) {
    return workspaceAccess;
  }

  return { ...workspaceAccess, context };
}
