export type WorkspaceUsageRow = {
  id: string;
  is_demo: boolean | null;
};

export type PersonalWorkspaceUsage = {
  workspaceCount: number;
  memoryBlockCount: number;
};

export async function getPersonalWorkspaceUsage(
  workspaces: readonly WorkspaceUsageRow[] | null | undefined,
  countMemories: (workspaceIds: string[]) => Promise<number>,
): Promise<PersonalWorkspaceUsage> {
  const personalWorkspaceIds = (workspaces ?? [])
    .filter((workspace) => workspace.is_demo !== true)
    .map((workspace) => workspace.id);

  if (personalWorkspaceIds.length === 0) {
    return { workspaceCount: 0, memoryBlockCount: 0 };
  }

  return {
    workspaceCount: personalWorkspaceIds.length,
    memoryBlockCount: await countMemories(personalWorkspaceIds),
  };
}
