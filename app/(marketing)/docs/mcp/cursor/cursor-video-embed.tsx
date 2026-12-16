"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Play } from "lucide-react";

type CursorVideoEmbedProps = {
  videoId: string;
  title: string;
};

/**
 * Monochrome YouTube walkthrough embed with a dark fallback state and direct
 * YouTube link when the iframe is blocked, offline, or fails to load.
 */
export function CursorVideoEmbed({ videoId, title }: CursorVideoEmbedProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "fallback">(
    "loading"
  );

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;

  useEffect(() => {
    if (status !== "loading") return;

    const isOffline =
      typeof navigator !== "undefined" && navigator.onLine === false;
    const delayMs = isOffline ? 0 : 2500;

    const timer = window.setTimeout(() => {
      setStatus((prev) => (prev === "loading" ? "fallback" : prev));
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    function handleOffline() {
      setStatus("fallback");
    }

    window.addEventListener("offline", handleOffline);
    return () => window.removeEventListener("offline", handleOffline);
  }, []);

  if (status === "fallback") {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-xl border border-zinc-800 bg-zinc-950 px-6 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300">
          <Play className="h-5 w-5" />
        </div>

        <div className="max-w-md space-y-1">
          <p className="text-sm font-medium text-zinc-200">{title}</p>
          <p className="text-xs leading-5 text-zinc-500">
            Embedded video preview is unavailable in this browser or network
            environment.
          </p>
        </div>

        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800 hover:text-white"
        >
          <span>Watch on YouTube</span>
          <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
        </a>
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
      {status === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-950 text-zinc-500">
          <span className="font-mono text-xs">Loading walkthrough…</span>
        </div>
      )}
      <iframe
        className="relative z-10 h-full w-full"
        src={embedUrl}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("fallback")}
      />
    </div>
  );
}
