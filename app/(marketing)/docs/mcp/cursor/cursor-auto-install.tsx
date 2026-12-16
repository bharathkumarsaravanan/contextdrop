"use client";

import { useEffect, useState } from "react";

/**
 * Detects ?install=1 on /docs/mcp/cursor without firing an unprompted
 * cursor:// navigation on mount (which causes ERR_DISALLOWED_URL when the
 * custom scheme is blocked or unsupported). The manual "Add to Cursor" button
 * handles the cursor:// deeplink cleanly on user click.
 */
export function CursorAutoInstall({ href }: { href: string }) {
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!href.startsWith("cursor://")) return;

    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get("install") === "1") {
      setShowInstallPrompt(true);
    }
  }, [href]);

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
