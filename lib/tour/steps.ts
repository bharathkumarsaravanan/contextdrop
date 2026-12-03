export type TourRouteType = "dashboard" | "workspace" | "mcp-config";

export interface ProductTourStep {
  id: string;
  title: string;
  description: string;
  helperText?: string;
  routeType: TourRouteType;
  targetSelectors: string[];
}

export const PRODUCT_TOUR_STEPS: readonly ProductTourStep[] = [
  {
    id: "workspace",
    title: "Your workspace",
    description:
      "A workspace holds all persistent knowledge for one project—its architecture, decisions, and conventions.",
    helperText:
      "Click Next and we'll spin up a temporary tour workspace for you (automatically deleted when the tour ends).",
    routeType: "dashboard",
    targetSelectors: [
      '[data-tour="create-workspace"]',
      '[data-tour="workspace-list"]',
    ],
  },
  {
    id: "add-memory",
    title: "Add your first memory",
    description:
      "Save project architecture, product requirements, technical decisions, and coding conventions as reusable memories.",
    helperText:
      "Click Next to add a sample project memory inside this tour workspace.",
    routeType: "workspace",
    targetSelectors: ['[data-tour="add-memory"]'],
  },
  {
    id: "organize-knowledge",
    title: "Find and organize knowledge",
    description:
      "Search across your saved memories as your project grows, or open Contexts to bundle selected memories into structured prompts.",
    helperText:
      "Your sample memory is live—Next will select this workspace for MCP.",
    routeType: "workspace",
    targetSelectors: [
      '[data-tour="memory-search"]',
      '[data-tour="workspace-contexts-tab"]',
    ],
  },
  {
    id: "connect-ai",
    title: "Connect your AI",
    description:
      "We've selected your tour workspace as the Active MCP Workspace. Copy the MCP Server URL so your AI tools know which project memory to read.",
    helperText:
      "When you finish or skip the tour, the temporary tour workspace is cleaned up automatically.",
    routeType: "mcp-config",
    targetSelectors: [
      '[data-tour="mcp-workspace-selector"]',
      '[data-tour="mcp-server-url"]',
    ],
  },
  {
    id: "mcp-setup-guide",
    title: "Follow the Setup Guide",
    description:
      "Open the Setup Guide for step-by-step instructions to connect Cursor, Claude, ChatGPT, or Gemini via MCP.",
    helperText:
      "Once connected and authorized, your AI client can read and search your workspace memory.",
    routeType: "mcp-config",
    targetSelectors: ['[data-tour="mcp-setup-guide"]'],
  },
] as const;

export const PRODUCT_TOUR_TOTAL_STEPS = PRODUCT_TOUR_STEPS.length;

export function extractWorkspaceIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/dashboard\/workspaces\/([^/?#]+)/);
  return match ? match[1] : null;
}

export function resolveTourNavigationTarget(
  stepIndex: number,
  pathname: string,
  preferredWorkspaceId: string | null,
): string | null {
  const step = PRODUCT_TOUR_STEPS[stepIndex];
  if (!step) {
    return null;
  }

  if (step.routeType === "dashboard") {
    return pathname === "/dashboard" ? null : "/dashboard";
  }

  if (step.routeType === "workspace") {
    const currentWorkspaceId = extractWorkspaceIdFromPath(pathname);
    if (currentWorkspaceId && pathname === `/dashboard/workspaces/${currentWorkspaceId}`) {
      return null;
    }
    const targetWorkspaceId = currentWorkspaceId ?? preferredWorkspaceId;
    if (!targetWorkspaceId) {
      return null;
    }
    return `/dashboard/workspaces/${targetWorkspaceId}`;
  }

  if (step.routeType === "mcp-config") {
    return "/dashboard/config?tab=mcp";
  }

  return null;
}
