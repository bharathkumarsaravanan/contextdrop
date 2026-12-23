import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyContextButton } from "@/components/shared/copy-button";
import { McpEndpointCopy } from "@/components/marketing/mcp-endpoint-copy";

const MCP_SERVER_URL = "https://mcp.usecontextdrop.com/mcp";

const GROK_BUILD_CONFIG = `{
  "mcpServers": {
    "contextdrop": {
      "transport": "streamable-http",
      "url": "${MCP_SERVER_URL}"
    }
  }
}`;

export const metadata: Metadata = {
  title: "Grok Build MCP Setup",
  description:
    "Connect Grok Build to shared workspace memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp) with OAuth 2.1 to prevent .cursorrules and CLAUDE.md drift.",
  alternates: {
    canonical: "/docs/mcp/grok-build",
  },
  openGraph: {
    title: "Grok Build MCP Setup | ContextDrop",
    description:
      "Connect Grok Build to shared workspace memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp) with OAuth 2.1.",
  },
  twitter: {
    title: "Grok Build MCP Setup | ContextDrop",
    description:
      "Connect Grok Build to shared workspace memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp).",
  },
};

export default function GrokBuildMcpPage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-white">
      <div className="mx-auto max-w-4xl px-6 py-12 sm:py-16">
        <Link
          href="/docs/mcp"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-zinc-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to MCP setup
        </Link>

        {/* Header */}
        <div className="mt-10">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-zinc-400">
            Grok Build Setup
          </p>

          <h1 className="mt-3 text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
            Connect ContextDrop to Grok Build
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg">
            Connect Grok Build to your shared ContextDrop workspace memory over
            remote Streamable HTTP MCP so architectural decisions stay synced
            with Cursor, Claude, and ChatGPT.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              className="h-10 rounded-lg border border-zinc-200 bg-zinc-100 px-5 text-sm font-medium text-zinc-950 hover:bg-white"
              asChild
            >
              <Link href="/signup?client=grok-build">Start Free</Link>
            </Button>

            <McpEndpointCopy url={MCP_SERVER_URL} />
          </div>
        </div>

        {/* Step 1: Server URL & Config */}
        <section className="mt-12">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-zinc-400">
            Step 1
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight text-zinc-100">
            Add the remote Streamable HTTP MCP server
          </h2>

          <p className="mt-3 text-sm leading-6 text-zinc-400">
            Configure Grok Build&apos;s MCP settings with the remote
            Streamable HTTP endpoint below.
          </p>

          <div className="mt-5 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
              <p className="font-mono text-xs font-medium text-zinc-400">
                grok-build mcp.json
              </p>
              <CopyContextButton title="Config" content={GROK_BUILD_CONFIG} />
            </div>

            <pre className="overflow-x-auto p-5 text-sm leading-6 text-zinc-300">
              <code>{GROK_BUILD_CONFIG}</code>
            </pre>
          </div>
        </section>

        {/* Step 2: OAuth 2.1 Notes */}
        <section className="mt-12 rounded-2xl border border-zinc-800 bg-zinc-900/30 p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-2">
              <ShieldCheck className="h-5 w-5 text-zinc-300" />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-zinc-100">
                OAuth 2.1 authentication notes
              </h2>

              <ul className="mt-3 space-y-2.5 text-sm leading-6 text-zinc-400">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-zinc-300" />
                  <span>
                    ContextDrop uses OAuth 2.1 with PKCE and dynamic client
                    registration—no long-lived API keys in local config files.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-zinc-300" />
                  <span>
                    On first connection, Grok Build opens your browser to sign
                    in and authorize access to your active ContextDrop
                    workspace.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-zinc-300" />
                  <span>
                    If a token expires, the server returns{" "}
                    <code className="font-mono text-xs text-zinc-200">
                      401 Unauthorized
                    </code>{" "}
                    with{" "}
                    <code className="font-mono text-xs text-zinc-200">
                      WWW-Authenticate
                    </code>{" "}
                    so Grok Build refreshes or re-authorizes cleanly (see{" "}
                    <Link
                      href="/docs/oauth-401-retry-loop"
                      className="text-zinc-200 underline underline-offset-4 hover:text-white"
                    >
                      OAuth 401 troubleshooting
                    </Link>
                    ).
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Footer CTA */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 pt-8">
          <p className="text-sm text-zinc-400">
            Ready to connect Grok Build?
          </p>

          <Button
            size="sm"
            className="rounded-lg border border-zinc-200 bg-zinc-100 px-4 text-zinc-950 hover:bg-white"
            asChild
          >
            <Link href="/signup?client=grok-build">Start Free</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
