"use client";

import { useEffect } from "react";

export function CursorAutoInstall({ href }: { href: string }) {
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);

    if (searchParams.get("install") === "1") {
      window.location.href = href;
    }
  }, [href]);

  return null;
}
