import { ReactNode } from "react";
import Link from "next/link";
import { Settings } from "lucide-react";
import { getWorkspaces, getRecentlyUsedWorkspaces } from "@/lib/workspaces";
import { getUserPreferences } from "@/lib/user-preferences";
import { DashboardSidebar } from "@/components/layouts/dashboard-sidebar";
import { ProductTourProvider } from "@/components/tour/product-tour-provider";
import { TourTriggerButton } from "@/components/tour/tour-trigger-button";

type Props = { children: ReactNode };

export default async function DashboardLayout({ children }: Props) {
  const [workspaces, recentlyUsedWorkspaces, preferences] = await Promise.all([
    getWorkspaces(),
    getRecentlyUsedWorkspaces(),
    getUserPreferences(),
  ]);
  const defaultWorkspaceId =
    recentlyUsedWorkspaces[0]?.id ?? workspaces[0]?.id ?? null;

  return (
    <ProductTourProvider
      defaultWorkspaceId={defaultWorkspaceId}
      defaultActiveMcpWorkspaceId={preferences?.active_mcp_workspace_id ?? null}
    >
      <main className="min-h-screen bg-zinc-950 text-white">
        <div className="flex">
          <DashboardSidebar
            workspaces={workspaces}
            recentlyUsedWorkspaces={recentlyUsedWorkspaces}
          />

          <div className="min-w-0 flex-1">
            <header className="flex items-center justify-between border-b border-zinc-800/80 px-6 py-3 lg:hidden">
              <Link href="/dashboard" className="text-base font-bold">
                ContextDrop
              </Link>
              <div className="flex items-center gap-2">
                <TourTriggerButton
                  compact
                  className="h-8 gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 text-xs text-zinc-300 hover:bg-zinc-900 hover:text-white"
                />
                <Link
                  href="/dashboard/config"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 text-xs text-zinc-300 hover:bg-zinc-900 hover:text-white"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Settings
                </Link>
              </div>
            </header>
            <div className="mx-auto max-w-6xl p-6">{children}</div>
          </div>
        </div>
      </main>
    </ProductTourProvider>
  );
}
