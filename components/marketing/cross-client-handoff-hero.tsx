'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Copy, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { handleCopy } from '@/lib/utils';

const MCP_SERVER_URL = 'https://mcp.usecontextdrop.com/mcp';

type ClientId = 'claude' | 'chatgpt' | 'grok-build';

type ClientOption = {
  id: ClientId;
  label: string;
};

const CLIENTS: ClientOption[] = [
  { id: 'claude', label: 'Claude' },
  { id: 'chatgpt', label: 'ChatGPT' },
  { id: 'grok-build', label: 'Grok Build' },
];

type DecisionKey = 'rls' | 'drizzle';

const DECISIONS: Record<
  DecisionKey,
  {
    prompt: string;
    memoryTitle: string;
    recallByClient: Record<ClientId, string>;
  }
> = {
  rls: {
    prompt: "Let's use Supabase RLS for tenant isolation.",
    memoryTitle: 'Decision · Tenant isolation via Supabase RLS',
    recallByClient: {
      claude:
        'Recalled from ContextDrop MCP: creating invoices with row-level security policies scoped to tenant_id.',
      chatgpt:
        'Using saved decision (Supabase RLS): adding invoices table with ENABLE ROW LEVEL SECURITY and tenant_id policy.',
      'grok-build':
        'ContextDrop MCP memory loaded: enforcing Supabase RLS tenant_id policies on the new invoices table.',
    },
  },
  drizzle: {
    prompt: 'Use Drizzle + app-level guards',
    memoryTitle: 'Decision · Tenant isolation via Drizzle + app-level guards',
    recallByClient: {
      claude:
        'Recalled from ContextDrop MCP: defining invoices in Drizzle schema with app-level tenant guard middleware.',
      chatgpt:
        'Using saved decision (Drizzle + app-level guards): adding invoices schema and explicit where(eq(tenantId)) guards.',
      'grok-build':
        'ContextDrop MCP memory loaded: scaffolding Drizzle invoices table with app-level tenant guard checks.',
    },
  },
};

/**
 * Monochrome above-the-fold Hero with an interactive 2-pane Cross-Client Handoff
 * simulator demonstrating persistent Streamable HTTP MCP memory across clients.
 */
export function CrossClientHandoffHero() {
  const [selectedClient, setSelectedClient] = useState<ClientId>('claude');
  const [decisionKey, setDecisionKey] = useState<DecisionKey>('rls');
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'synced'>(
    'idle'
  );
  const [recalled, setRecalled] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const activeDecision = DECISIONS[decisionKey];

  useEffect(() => {
    if (syncState !== 'syncing') return;

    const timer = window.setTimeout(() => {
      setSyncState('synced');
      setRecalled(true);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [syncState]);

  async function onCopyMcpUrl() {
    const result = await handleCopy(MCP_SERVER_URL);
    if (result.success) {
      toast.success('MCP URL copied.');
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } else {
      toast.error('Failed to copy MCP URL.');
    }
  }

  function handleSaveDecision() {
    setRecalled(false);
    setSyncState('syncing');
  }

  function handleToggleDecision() {
    const nextKey: DecisionKey = decisionKey === 'rls' ? 'drizzle' : 'rls';
    setDecisionKey(nextKey);
    if (syncState === 'synced') {
      setRecalled(false);
      setSyncState('syncing');
    }
  }

  function handleRunNewChat() {
    if (syncState !== 'synced') return;
    setRecalled(false);
    window.setTimeout(() => {
      setRecalled(true);
    }, 120);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(320px,0.82fr)_minmax(0,1.18fr)] lg:items-center">
      {/* Left column: SSR-rendered headline, subcopy, and CTAs */}
      <div>
        <h1 className="text-4xl font-semibold tracking-tight text-zinc-50 sm:text-5xl">
          One AI decides. Every other AI remembers.
        </h1>

        <p className="mt-4 text-base leading-7 text-zinc-400">
          Shared project memory over remote Streamable HTTP MCP (
          <code className="font-mono text-xs text-zinc-200 sm:text-sm">
            {MCP_SERVER_URL}
          </code>
          ). Stop repeating yourself across Cursor, Claude, ChatGPT, and Grok
          Build.
        </p>

        <div className="mt-3 flex w-full max-w-md items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 pl-3">
          <input
            type="text"
            readOnly
            value={MCP_SERVER_URL}
            aria-label="MCP Server URL"
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 truncate bg-transparent font-mono text-xs text-zinc-300 outline-none selection:bg-zinc-700 sm:text-sm"
          />
          <button
            type="button"
            onClick={onCopyMcpUrl}
            aria-label="Copy MCP URL"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800 hover:text-white"
          >
            {copiedUrl ? (
              <>
                <Check className="h-3.5 w-3.5 text-zinc-100" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-zinc-400" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Button
            size="lg"
            className="h-auto whitespace-nowrap rounded-lg border border-zinc-200 bg-zinc-100 px-5 py-2.5 text-sm font-medium text-zinc-950 hover:bg-white"
            asChild
          >
            <Link href={`/signup?client=${selectedClient}`}>Start Free</Link>
          </Button>

          <Button
            size="lg"
            variant="outline"
            className="h-auto whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-100 hover:border-zinc-500 hover:bg-zinc-800 hover:text-white"
            asChild
          >
            <Link href="/docs/mcp/cursor?install=1">Install in Cursor</Link>
          </Button>
        </div>

        
      </div>

      {/* Right column: Interactive 2-pane Cross-Client Handoff simulator */}
      <div className="min-w-0">
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:p-5">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_116px_minmax(0,1fr)] md:items-center md:gap-2">
            {/* Left card: Session A · Cursor */}
            <div className="flex min-h-[268px] min-w-0 flex-col justify-between rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                  <span className="whitespace-nowrap font-mono text-xs font-medium text-zinc-200">
                    Session A · Cursor
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-zinc-400">
                    write
                  </span>
                </div>

                <div className="mt-4 rounded-md border border-zinc-800 bg-zinc-950 p-3">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    You
                  </p>
                  <p className="mt-1.5 text-sm leading-5 text-zinc-100">
                    {activeDecision.prompt}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={handleSaveDecision}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-white"
                >
                  <span>
                    {syncState === 'synced' ? 'Saved to MCP' : 'Save decision'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleDecision}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-[11px] text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Change decision</span>
                </button>
              </div>
            </div>

            {/* Center connector: vertical on mobile (< md), horizontal (line - pill - line) on md+ */}
            <div className="flex w-full flex-col items-center justify-center md:flex-row">
              <div
                className={`h-3.5 w-px transition-colors duration-300 md:h-px md:w-0 md:flex-1 ${
                  syncState === 'idle' ? 'bg-white/15' : 'bg-white/60'
                }`}
              />

              <div className="flex shrink-0 flex-col items-center gap-0.5 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-center">
                <span className="whitespace-nowrap font-mono text-[9px] font-medium leading-tight text-zinc-200">
                  ContextDrop MCP
                </span>
                <span
                  className={`font-mono text-[9px] leading-tight transition-colors duration-300 ${
                    syncState === 'synced'
                      ? 'text-zinc-100'
                      : syncState === 'syncing'
                        ? 'text-zinc-300'
                        : 'text-zinc-400'
                  }`}
                >
                  {syncState === 'synced'
                    ? 'Synced'
                    : syncState === 'syncing'
                      ? 'Syncing…'
                      : 'Idle'}
                </span>
              </div>

              <div
                className={`h-3.5 w-px transition-colors duration-300 md:h-px md:w-0 md:flex-1 ${
                  syncState === 'synced' ? 'bg-white/60' : 'bg-white/15'
                }`}
              />
            </div>

            {/* Right card: Session B with switchable client tabs */}
            <div className="flex min-h-[268px] min-w-0 flex-col justify-between rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
              <div>
                <div className="border-b border-zinc-800 pb-2.5">
                  <div className="font-mono text-xs font-medium text-zinc-200">
                    Session B
                  </div>
                  <div
                    role="tablist"
                    aria-label="Target MCP client"
                    className="mt-2 flex flex-wrap gap-1.5"
                  >
                    {CLIENTS.map((client) => {
                      const active = selectedClient === client.id;
                      return (
                        <button
                          key={client.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedClient(client.id)}
                          className={`whitespace-nowrap rounded px-2 py-0.5 font-mono text-[11px] transition-colors ${
                            active
                              ? 'bg-zinc-100 text-zinc-950'
                              : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                          }`}
                        >
                          {client.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    disabled={syncState !== 'synced'}
                    onClick={handleRunNewChat}
                    className={`w-full rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                      syncState === 'synced'
                        ? 'border-zinc-700 bg-zinc-950 text-zinc-100 hover:border-zinc-500'
                        : 'cursor-not-allowed border-zinc-800/80 bg-zinc-950/50 text-zinc-400'
                    }`}
                  >
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      NEW CHAT
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] text-zinc-400">
                      {syncState === 'synced'
                        ? 'Unlocked'
                        : 'Unlocks after saving decision'}
                    </span>
                    <span className="mt-1.5 block font-medium">
                      New chat: Add invoices table
                    </span>
                  </button>
                </div>
              </div>

              <div className="mt-4 min-h-[108px] rounded-md border border-zinc-800 bg-zinc-950 p-3">
                {syncState === 'synced' && recalled ? (
                  <div className="space-y-1.5 transition-opacity duration-300">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[10px] text-zinc-400">
                        {activeDecision.memoryTitle}
                      </p>
                      <span className="shrink-0 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] text-zinc-300">
                        {CLIENTS.find((c) => c.id === selectedClient)?.label}
                      </span>
                    </div>
                    <p className="text-xs leading-5 text-zinc-200">
                      {activeDecision.recallByClient[selectedClient]}
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[82px] items-center justify-center text-center">
                    <p className="font-mono text-xs text-zinc-400">
                      {syncState === 'syncing'
                        ? 'Syncing memory over MCP…'
                        : 'Waiting for decision from Session A…'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
