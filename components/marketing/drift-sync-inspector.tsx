'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';

type DecisionTopicId = 'tenant-isolation' | 'auth-strategy' | 'api-validation';

type DecisionFixture = {
  id: DecisionTopicId;
  label: string;
  memoryKey: string;
  originalRule: string;
  updatedRule: string;
};

const DECISION_FIXTURES: DecisionFixture[] = [
  {
    id: 'tenant-isolation',
    label: 'Tenant isolation',
    memoryKey: 'decision:tenant-isolation',
    originalRule: 'Use Supabase RLS policies scoped to tenant_id on every table.',
    updatedRule:
      'Use Drizzle ORM with explicit app-level tenant_id guard middleware.',
  },
  {
    id: 'auth-strategy',
    label: 'Auth strategy',
    memoryKey: 'decision:auth-strategy',
    originalRule: 'Use session cookies with Supabase Auth SSR middleware.',
    updatedRule:
      'Verify short-lived JWTs at the API edge with OAuth 2.1 PKCE.',
  },
  {
    id: 'api-validation',
    label: 'API validation',
    memoryKey: 'decision:api-validation',
    originalRule: 'Validate route payloads with manual TypeScript type guards.',
    updatedRule:
      'Enforce strict Zod schemas on all route handlers and MCP tool inputs.',
  },
];

/**
 * Monochrome interactive Drift vs. Sync Inspector comparing static rules files
 * against live ContextDrop workspace memory via update_memory.
 */
export function DriftSyncInspector() {
  const [selectedTopic, setSelectedTopic] =
    useState<DecisionTopicId>('tenant-isolation');
  const [simulatedChange, setSimulatedChange] = useState(true);

  const activeFixture =
    DECISION_FIXTURES.find((item) => item.id === selectedTopic) ??
    DECISION_FIXTURES[0];

  const rightRule = simulatedChange
    ? activeFixture.updatedRule
    : activeFixture.originalRule;

  return (
    <div className="mt-10 space-y-4">
      {/* Controls: 3-option decision switcher + Simulate change toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Decision topic"
          className="flex flex-wrap items-center gap-1.5"
        >
          {DECISION_FIXTURES.map((topic) => {
            const active = topic.id === selectedTopic;
            return (
              <button
                key={topic.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedTopic(topic.id)}
                className={`whitespace-nowrap rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                  active
                    ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {topic.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-pressed={simulatedChange}
          onClick={() => setSimulatedChange((prev) => !prev)}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
            simulatedChange
              ? 'border-zinc-600 bg-zinc-900 text-zinc-100 hover:border-zinc-500'
              : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
          }`}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>
            Simulate change: {simulatedChange ? 'Updated' : 'Original'}
          </span>
        </button>
      </div>

      {/* 2-column comparison grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Left card: static rules file */}
        <div className="flex min-h-[220px] flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <span className="font-mono text-xs font-medium text-zinc-300">
                CLAUDE.md / .cursorrules
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                  simulatedChange
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                {simulatedChange ? 'Stale' : 'Static'}
              </span>
            </div>

            <div className="mt-4 rounded-lg border border-zinc-800/80 bg-zinc-900/30 p-3.5">
              <p className="font-mono text-[11px] text-zinc-400">
                ## {activeFixture.label}
              </p>
              <p className="mt-1.5 text-sm leading-6 text-zinc-300">
                {activeFixture.originalRule}
              </p>
            </div>
          </div>

          <p className="mt-4 font-mono text-xs text-zinc-400">
            Manual edit needed per repo &amp; tool
          </p>
        </div>

        {/* Right card: ContextDrop Workspace */}
        <div className="flex min-h-[220px] flex-col justify-between rounded-xl border border-zinc-700 bg-zinc-950 p-5">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <span className="font-mono text-xs font-medium text-zinc-100">
                ContextDrop Workspace
              </span>
              <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-100">
                Synced
              </span>
            </div>

            <div className="mt-4 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3.5 transition-colors duration-200">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-400">
                <span>{activeFixture.memoryKey}</span>
                <span className="text-zinc-400">
                  {simulatedChange ? 'via update_memory' : 'via save_memory'}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-6 text-zinc-100">
                {rightRule}
              </p>
            </div>
          </div>

          <p className="mt-4 font-mono text-xs text-zinc-400">
            Synced across Cursor, Claude, ChatGPT &amp; Grok Build
          </p>
        </div>
      </div>
    </div>
  );
}
