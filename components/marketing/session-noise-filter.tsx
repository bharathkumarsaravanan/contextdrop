'use client';

import { useState } from 'react';

type AccessMode = 'all' | 'per-session';

type ConversationRow = {
  id: string;
  conversation: string;
  target: string;
};

const ALLOW_ALL_ROWS: ConversationRow[] = [
  {
    id: 'auth',
    conversation: 'Building authentication',
    target: 'reads/writes Active: ContextDrop',
  },
  {
    id: 'mcp-search',
    conversation: 'Fixing MCP search',
    target: 'reads/writes Active: ContextDrop',
  },
  {
    id: 'landing',
    conversation: 'Building landing page',
    target: 'reads/writes Active: ContextDrop',
  },
];

const PER_SESSION_ROWS: ConversationRow[] = [
  {
    id: 'auth',
    conversation: 'Building authentication',
    target: 'attached to Kairo (via contextdrop_attach)',
  },
  {
    id: 'mcp-search',
    conversation: 'Fixing MCP search',
    target: 'attached to ContextDrop (via contextdrop_attach)',
  },
  {
    id: 'landing',
    conversation: 'Building landing page',
    target: 'attached to Client Website (via contextdrop_attach)',
  },
];

/**
 * Monochrome preview card demonstrating Session-Level Workspace Access via
 * contextdrop_attach with fixed min-height to prevent CLS.
 */
export function SessionNoiseFilter() {
  const [mode, setMode] = useState<AccessMode>('per-session');
  const rows = mode === 'all' ? ALLOW_ALL_ROWS : PER_SESSION_ROWS;

  return (
    <div className="mx-auto max-w-4xl rounded-xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-zinc-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-zinc-100">
              Session-Level Workspace Access
            </h3>
            <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
              Preview · Coming soon
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Attach each AI conversation to its own project workspace via{' '}
            <code className="font-mono text-zinc-200">contextdrop_attach</code>{' '}
            — no global workspace switching.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Workspace access mode"
          className="flex w-full shrink-0 rounded-lg border border-zinc-800 bg-zinc-900/60 p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'all'}
            onClick={() => setMode('all')}
            className={`flex-1 rounded-md px-2 py-1.5 text-center font-mono text-[11px] transition-colors sm:flex-initial sm:whitespace-nowrap sm:px-3 sm:py-1 sm:text-xs ${
              mode === 'all'
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Allow all sessions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'per-session'}
            onClick={() => setMode('per-session')}
            className={`flex-1 rounded-md px-2 py-1.5 text-center font-mono text-[11px] transition-colors sm:flex-initial sm:whitespace-nowrap sm:px-3 sm:py-1 sm:text-xs ${
              mode === 'per-session'
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Choose per session
          </button>
        </div>
      </div>

      <div className="mt-4 min-h-[228px] space-y-2.5">
        {rows.map((row) => (
          <div
            key={row.id}
            className={`flex flex-col justify-between gap-1.5 rounded-lg border px-3.5 py-2.5 sm:flex-row sm:items-center ${
              mode === 'all'
                ? 'border-zinc-800/80 bg-zinc-950 text-zinc-300'
                : 'border-zinc-800 bg-zinc-900/40 text-zinc-100'
            }`}
          >
            <span className="text-xs font-medium sm:text-sm">
              {row.conversation}
            </span>
            <span className="shrink-0 font-mono text-[11px] text-zinc-400">
              {row.target}
            </span>
          </div>
        ))}

        <div className="min-h-[38px] pt-1">
          {mode === 'per-session' ? (
            <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/30 px-3.5 py-2 font-mono text-[11px] text-zinc-300">
              Attach this conversation to my Kairo project in ContextDrop.
            </div>
          ) : (
            <div className="rounded-lg border border-zinc-800/60 bg-zinc-950 px-3.5 py-2 font-mono text-[11px] text-zinc-400">
              All open conversations share the single active workspace.
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 text-xs text-zinc-400">
        Uses explicit activation credentials per conversation — works alongside
        your existing active-workspace mode.
      </p>
    </div>
  );
}
