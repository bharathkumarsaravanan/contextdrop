"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useProductTour } from "@/components/tour/product-tour-provider";

const DISMISSAL_KEY = "contextdrop-founder-welcome-dismissed";

export function FounderWelcomeCard() {
  const { state, isHydrated } = useProductTour();
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;

    try {
      return window.localStorage.getItem(DISMISSAL_KEY) === "true";
    } catch {
      return false;
    }
  });

  if (
    !isHydrated ||
    dismissed ||
    (state.status !== "completed" && state.status !== "dismissed")
  ) {
    return null;
  }

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISSAL_KEY, "true");
    } catch {
      // Keep the card dismissible if browser storage is unavailable.
    }
    setDismissed(true);
  }

  return (
    <aside
      aria-labelledby="founder-welcome-title"
      className="relative rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 pr-12 sm:p-6 sm:pr-14"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss founder welcome message"
        className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
      <h2 id="founder-welcome-title" className="text-base font-semibold tracking-tight text-white">
        A personal note from the founder
      </h2>
      <div className="mt-3 max-w-3xl space-y-3 text-sm leading-6 text-zinc-400">
        <p>Hey! Thanks for giving ContextDrop a try.</p>
        <p>
          I&apos;m personally helping early users set up their project memory
          workflow. If you need help getting started or connecting your AI coding
          assistant, I&apos;d be happy to help.
        </p>
        <p>I&apos;d also love to know what you&apos;re building!</p>
      </div>
      <p className="mt-4 text-sm font-medium text-zinc-300">
        — Founder, ContextDrop
      </p>
    </aside>
  );
}
