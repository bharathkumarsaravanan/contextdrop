'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { handleCopy } from '@/lib/utils';

type McpEndpointCopyProps = {
  url: string;
};

/**
 * Monochrome inline copyable MCP server endpoint bar for the landing hero.
 */
export function McpEndpointCopy({ url }: McpEndpointCopyProps) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    const result = await handleCopy(url);
    if (result.success) {
      toast.success('MCP server URL copied.');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Failed to copy MCP server URL.');
    }
  }

  return (
    <div className="inline-flex max-w-full items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-300 sm:text-sm">
      <span className="truncate select-all">{url}</span>
      <button
        type="button"
        onClick={onCopy}
        aria-label="Copy MCP server URL"
        className="inline-flex shrink-0 items-center gap-1.5 rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-sans font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-white"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-zinc-100" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-zinc-400" />
            <span>Copy URL</span>
          </>
        )}
      </button>
    </div>
  );
}
