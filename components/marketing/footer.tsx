import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-zinc-800">
      <div className="container mx-auto max-w-6xl px-6 py-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-zinc-100">
              <Sparkles className="h-5 w-5" />
              <span className="font-semibold">ContextDrop</span>
            </div>

            <p className="mt-3 max-w-sm text-sm text-zinc-400">
              Persistent project memory for your AI development workflow.
            </p>
          </div>

          <div className="flex flex-wrap gap-6">
            <a
              href="#features"
              className="text-sm text-zinc-400 transition-colors hover:text-zinc-100"
            >
              Features
            </a>

            <a
              href="#how-it-works"
              className="text-sm text-zinc-400 transition-colors hover:text-zinc-100"
            >
              How It Works
            </a>
            <a
              href="https://glama.ai/mcp/connectors/com.usecontextdrop.mcp/context-drop"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-zinc-400 transition-colors hover:text-zinc-100"
            >
              Glama
            </a>

            <Link
              href="/privacy"
              className="text-sm text-zinc-400 transition-colors hover:text-zinc-100"
            >
              Privacy
            </Link>

            <Link
              href="/terms"
              className="text-sm text-zinc-400 transition-colors hover:text-zinc-100"
            >
              Terms
            </Link>

            <Link
              href="/refund-policy"
              className="text-sm text-zinc-400 transition-colors hover:text-zinc-100"
            >
              Refund Policy
            </Link>

            <Link
              href="/contact"
              className="text-sm text-zinc-400 transition-colors hover:text-zinc-100"
            >
              Contact
            </Link>
          </div>
        </div>
      </div>

      <div className="h-px bg-zinc-800" />

      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-4 text-sm text-zinc-400 md:flex-row md:justify-between">
        <p>© 2026 ContextDrop</p>

        <p>Built for Cursor & Claude with MCP</p>
      </div>
    </footer>
  );
}
