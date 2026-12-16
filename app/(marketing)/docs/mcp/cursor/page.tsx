import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check, ExternalLink, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyContextButton } from "@/components/shared/copy-button";
import { McpEndpointCopy } from "@/components/marketing/mcp-endpoint-copy";
import { CursorAutoInstall } from "./cursor-auto-install";

const MCP_SERVER_URL = "https://mcp.usecontextdrop.com/mcp";
const CURSOR_DEEPLINK_URL = "cursor://anysphere.cursor-deeplink/mcp/install?name=contextdrop&config=eyJ1cmwiOiJodHRwczovL21jcC51c2Vjb250ZXh0ZHJvcC5jb20vbWNwIn0=";
const CURSOR_MCP_JSON = `{
  "mcpServers": {
    "contextdrop": {
      "url": "${MCP_SERVER_URL}"
    }
  }
}`;

export const metadata: Metadata = {
  title: "Cursor MCP Setup",
  description:
    "Install ContextDrop in Cursor with one click or .cursor/mcp.json to share workspace memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp) and prevent .cursorrules and CLAUDE.md drift.",
  openGraph: {
    title: "Cursor MCP Setup | ContextDrop",
    description:
      "Connect Cursor to shared workspace memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp) to prevent .cursorrules and CLAUDE.md drift across sessions and tools.",
  },
  twitter: {
    title: "Cursor MCP Setup | ContextDrop",
    description:
      "Connect Cursor to shared workspace memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp) to prevent .cursorrules and CLAUDE.md drift.",
  },
};

export default function CursorMcpPage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-white">
      <div className="mx-auto max-w-4xl px-6 py-12 sm:py-16">
        {/* Back */}
        <Link
          href="/docs/mcp"
          className="inline-flex items-center gap-2 text-sm text-zinc-500 transition hover:text-zinc-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to MCP setup
        </Link>

        {/* Header */}
        <div className="mt-10">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">
            Cursor Setup
          </p>

          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
            Connect ContextDrop to Cursor
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg">
            Connect Cursor to ContextDrop and give it access to your persistent
            project memory through MCP.
          </p>
        </div>

        <CursorAutoInstall href={CURSOR_DEEPLINK_URL} />

        <div className="mt-10 flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/30 p-5">
          <div>
            <p className="text-sm font-medium">One-Click Install</p>
            <p className="mt-1 text-sm text-zinc-500">
              Open Cursor and pre-fill the ContextDrop MCP configuration automatically.
            </p>
          </div>

          <Button variant="outline" size="sm" asChild>
            <a href={CURSOR_DEEPLINK_URL}>
              Add to Cursor
              <ExternalLink className="ml-2 h-3.5 w-3.5" />
            </a>
          </Button>
        </div>

        {/* Video */}
        <section className="mt-10">
          <div className="aspect-video w-full overflow-hidden rounded-lg border bg-black">
            <iframe
              className="h-full w-full"
              src="https://www.youtube-nocookie.com/embed/XjAhmfZpVFI"
              title="One-Click MCP Setup: Install ContextDrop in Cursor"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </section>

        {/* Before you start */}
        <section className="mt-12">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">
            Before you start
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            What you need
          </h2>

          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/30 p-5">
            <ul className="space-y-3 text-sm text-zinc-400">
              <li className="flex items-start gap-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-400" />A
                ContextDrop account
              </li>

              <li className="flex items-start gap-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-400" />
                Cursor installed
              </li>
            </ul>
          </div>
        </section>

        {/* Step 1 */}
        <section className="mt-12">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">
            Step 1
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Create the MCP configuration
          </h2>

          <p className="mt-3 text-sm leading-6 text-zinc-500">
            In the root of your Cursor project, create a{" "}
            <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">
              .cursor/mcp.json
            </code>{" "}
            file.
          </p>

          <div className="mt-4">
            <McpEndpointCopy url={MCP_SERVER_URL} />
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
              <p className="text-xs font-medium text-zinc-500">
                .cursor/mcp.json
              </p>
              <CopyContextButton title="JSON" content={CURSOR_MCP_JSON} />
            </div>

            <pre className="overflow-x-auto p-5 text-sm leading-6 text-zinc-300">
              <code>{CURSOR_MCP_JSON}</code>
            </pre>
          </div>
        </section>

        {/* Step 2 */}
        <section className="mt-12">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">
            Step 2
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Open {"Cursor's"} MCP settings
          </h2>

          <p className="mt-3 text-sm leading-6 text-zinc-500">
            After saving the configuration, open {"Cursor's"} MCP settings.
            ContextDrop will appear in your connected MCP servers.
          </p>

          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/30 p-5">
            <p className="text-sm font-medium text-zinc-300">ContextDrop</p>

            <p className="mt-1 text-sm text-zinc-500">
              Your ContextDrop MCP server will appear in the MCP list.
            </p>
          </div>
        </section>

        {/* Step 3 */}
        <section className="mt-12">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">
            Step 3
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Authenticate with ContextDrop
          </h2>

          <p className="mt-3 text-sm leading-6 text-zinc-500">
            On your first connection, Cursor will show that ContextDrop requires
            authentication.
          </p>

          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/30 p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-300">
                Authentication required
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-zinc-500">
              Click the authentication option and complete the ContextDrop OAuth
              flow in your browser. Sign in to ContextDrop and authorize the
              connection when prompted.
            </p>
          </div>
        </section>

        {/* Step 4 */}
        <section className="mt-12">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">
            Step 4
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Confirm the connection
          </h2>

          <p className="mt-3 text-sm leading-6 text-zinc-500">
            Once authentication is complete, Cursor reconnects to ContextDrop
            and the MCP server becomes available.
          </p>

          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/30 p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500/10">
                <Check className="h-4 w-4 text-green-400" />
              </div>

              <div>
                <p className="text-sm font-medium text-zinc-200">
                  ContextDrop connected
                </p>

                <p className="mt-1 text-xs text-zinc-500">
                  Your ContextDrop MCP tools are now available in Cursor.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Verify */}
        <section className="mt-12">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">
            Verify
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Verify the connection in ContextDrop
          </h2>

          <p className="mt-3 text-sm leading-6 text-zinc-500">
            You can also confirm that Cursor has been authorized from your
            ContextDrop dashboard.
          </p>

          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/30 p-5">
            <div className="flex items-center gap-3">
              <Check className="h-4 w-4 text-green-400" />

              <p className="text-sm font-medium text-zinc-200">
                Settings → MCP & Integrations → Authorized Clients
              </p>
            </div>

            <p className="mt-3 text-sm leading-6 text-zinc-500">
              Your Cursor connection will appear in the list of authorized MCP
              clients.
            </p>
          </div>
        </section>

        {/* Memory Instructions */}
        <section className="mt-12">
          <p className="text-sm font-medium uppercase tracking-wider text-primary">
            Step 5
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Configure Cursor for autonomous memory
          </h2>

          <p className="mt-3 text-sm leading-6 text-zinc-500">
            ContextDrop can automatically preserve durable project knowledge
            from your coding conversations. Add the following instruction to
            your Cursor project rules or instructions.
          </p>

          <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/30 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Recommended instruction
            </p>

            <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-4 text-sm leading-6 text-zinc-300">
              {`Use ContextDrop as the persistent memory layer for this project.

During normal coding conversations, recognize durable project-specific knowledge and proactively preserve it in ContextDrop without waiting for me to explicitly ask you to save it.

Use ContextDrop memory when you need existing project context, architectural decisions, requirements, constraints, conventions, preferences, workflows, or other durable project knowledge.

When new durable knowledge is established:
- Use save_memory when it should be added to project memory.
- Search existing memory first when related knowledge may already exist.
- If an existing memory has materially changed, use update_memory instead of creating a duplicate.
- Ignore information that is temporary, speculative, casual, generic programming knowledge, one-off questions, temporary debugging details, intermediate reasoning, or short-lived tasks.
- Never store secrets or credentials such as API keys, access tokens, refresh tokens, session cookies, database credentials, or signing/encryption keys.
- Avoid creating duplicate memories.
- Use the appropriate ContextDrop category and memory type.
- Continue working on my actual coding request normally after managing memory.
- Never claim that something was saved unless the ContextDrop tool call succeeds.

ContextDrop owns persistent memory. Do not create a separate memory document or maintain a separate memory system.

### Conversational Continuity

Memory operations should remain unobtrusive and must not interrupt the user's workflow.

When durable project knowledge is established:
- Search existing memories and save or update knowledge when appropriate.
- Continue the user's original task immediately after a successful operation.
- Do not announce routine memory searches or successful saves.
- Do not explain the memory-management process unless the user asks.
- Do not ask unrelated follow-up questions merely because a memory was saved.
- Never claim a save or update succeeded unless the tool confirms success.

Mention memory operations only when the user asks, when clarification is necessary, or when a meaningful conflict, failure, or important decision requires the user's attention.`}
            </pre>
          </div>

          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/20 p-5">
            <p className="text-sm font-medium text-zinc-200">
              Why this matters
            </p>

            <p className="mt-2 text-sm leading-6 text-zinc-500">
              Cursor recognizes durable project knowledge from your coding
              conversations, while ContextDrop handles persistent storage,
              duplicate detection, and updating existing project knowledge.
            </p>
          </div>
        </section>

        {/* Security */}
        <section className="mt-12 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="rounded-lg bg-zinc-800 p-2">
              <ShieldCheck className="h-5 w-5 text-zinc-300" />
            </div>

            <div>
              <h2 className="text-lg font-semibold">
                Secure OAuth authentication
              </h2>

              <p className="mt-2 text-sm leading-6 text-zinc-400">
                ContextDrop uses OAuth to authorize Cursor. You authenticate
                through ContextDrop without sharing your ContextDrop password
                with Cursor.
              </p>
            </div>
          </div>
        </section>

        {/* Back */}
        <div className="mt-12 border-t border-zinc-800 pt-8">
          <Link
            href="/docs/mcp"
            className="text-sm font-medium text-primary transition hover:underline"
          >
            ← Back to MCP setup
          </Link>
        </div>
      </div>
    </main>
  );
}
