import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { McpEndpointCopy } from "@/components/marketing/mcp-endpoint-copy";

const MCP_SERVER_URL = "https://mcp.usecontextdrop.com/mcp";

const BEFORE_RESPONSE = `HTTP/1.1 500 Internal Server Error
Content-Type: application/json

{"error": "token verification failed"}
# Result: MCP client treats 500 as transient and enters a retry storm.`;

const AFTER_RESPONSE = `HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer realm="contextdrop", error="invalid_token"
Content-Type: application/json

{"error": "invalid_token", "error_description": "Access token expired"}
# Result: MCP client halts retries and triggers clean OAuth 2.1 re-auth.`;

export const metadata: Metadata = {
  title: "Fixing MCP OAuth 401 Retry Loops",
  description:
    "Why remote Streamable HTTP MCP clients enter a retry storm on expired tokens when a worker returns 500, and how returning 401 + WWW-Authenticate triggers clean OAuth re-authentication.",
  alternates: {
    canonical: "/docs/oauth-401-retry-loop",
  },
  openGraph: {
    title: "Fixing MCP OAuth 401 Retry Loops | ContextDrop",
    description:
      "Why remote Streamable HTTP MCP clients retry on 500 expired-token errors and how 401 + WWW-Authenticate triggers clean OAuth re-auth.",
  },
  twitter: {
    title: "Fixing MCP OAuth 401 Retry Loops | ContextDrop",
    description:
      "Prevent Streamable HTTP MCP retry storms on expired tokens by returning 401 + WWW-Authenticate instead of 500.",
  },
};

export default function OAuth401RetryLoopPage() {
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
            Troubleshooting · OAuth 2.1
          </p>

          <h1 className="mt-3 text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
            Avoiding MCP OAuth Retry Storms on Expired Tokens
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg">
            Why returning <code className="font-mono text-sm text-zinc-200">500</code>{" "}
            for expired bearer tokens causes Streamable HTTP MCP clients to loop,
            and how <code className="font-mono text-sm text-zinc-200">401 Unauthorized</code>{" "}
            with <code className="font-mono text-sm text-zinc-200">WWW-Authenticate</code>{" "}
            triggers clean re-authentication.
          </p>
        </div>

        {/* Technical explanation */}
        <section className="mt-10 rounded-xl border border-zinc-800 bg-zinc-900/30 p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-zinc-300" />
            <div className="space-y-3 text-sm leading-6 text-zinc-400">
              <p>
                Remote Streamable HTTP MCP clients (Cursor, Claude, ChatGPT,
                Grok Build) treat <code className="font-mono text-xs text-zinc-200">5xx</code>{" "}
                responses as transient transport or worker failures and
                automatically retry with exponential backoff. When an expired
                or revoked OAuth token triggers an unhandled{" "}
                <code className="font-mono text-xs text-zinc-200">500</code>,
                the client never knows its token is stale and keeps hammering
                the endpoint.
              </p>
              <p>
                Returning{" "}
                <code className="font-mono text-xs text-zinc-200">
                  401 Unauthorized
                </code>{" "}
                with a standard{" "}
                <code className="font-mono text-xs text-zinc-200">
                  WWW-Authenticate: Bearer
                </code>{" "}
                header stops the retry loop immediately and signals the MCP
                client to refresh its token or re-run the OAuth 2.1 flow.
              </p>
            </div>
          </div>
        </section>

        {/* Before / After HTTP responses */}
        <section className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
            <div className="border-b border-zinc-800 px-4 py-2.5">
              <p className="font-mono text-xs text-zinc-400">
                Before · Causes retry storm
              </p>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-zinc-400">
              <code>{BEFORE_RESPONSE}</code>
            </pre>
          </div>

          <div className="overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950">
            <div className="border-b border-zinc-800 px-4 py-2.5">
              <p className="font-mono text-xs text-zinc-200">
                After · Clean OAuth re-auth
              </p>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-zinc-200">
              <code>{AFTER_RESPONSE}</code>
            </pre>
          </div>
        </section>

        {/* Endpoint & Setup Links */}
        <section className="mt-10 rounded-xl border border-zinc-800 bg-zinc-900/30 p-6">
          <p className="text-sm font-medium text-zinc-200">
            ContextDrop Remote Streamable HTTP MCP Endpoint
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Connect or reconnect your MCP client using the endpoint below or
            review the client setup guides.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <McpEndpointCopy url={MCP_SERVER_URL} />
            <Link
              href="/docs/mcp"
              className="text-sm text-zinc-300 underline underline-offset-4 hover:text-white"
            >
              View MCP Setup Guides →
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
