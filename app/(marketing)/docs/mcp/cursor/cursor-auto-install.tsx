"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Detects ?install=1 on /docs/mcp/cursor without firing an unprompted
 * cursor:// navigation on mount (which causes ERR_DISALLOWED_URL when the
 * custom scheme is blocked or unsupported). The manual "Add to Cursor" button
 * handles the cursor:// deeplink cleanly on user click.
 */
export function CursorAutoInstall({ href }: { href: string }) {
  const showInstallPrompt = useSyncExternalStore(
    emptySubscribe,
    () =>
      href.startsWith("cursor://") &&
      new URLSearchParams(window.location.search).get("install") === "1",
    () => false
  );

  if (!showInstallPrompt) return null;

  return (
    <div className="mt-6 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-xs text-zinc-400">
      Ready for Cursor one-click install. Click{" "}
      <span className="font-medium text-zinc-200">Add to Cursor</span> below to
      launch Cursor, or copy{" "}
      <code className="font-mono text-zinc-200">.cursor/mcp.json</code>.
    </div>
  );
}
