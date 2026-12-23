import type { Metadata } from 'next';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { LoginBtn } from '@/components/auth/login-btn';
import Link from 'next/link';
import { Header } from '@/components/marketing/header';
import { Footer } from '@/components/marketing/footer';
import { CrossClientHandoffHero } from '@/components/marketing/cross-client-handoff-hero';
import { DriftSyncInspector } from '@/components/marketing/drift-sync-inspector';
import { SessionNoiseFilter } from '@/components/marketing/session-noise-filter';
import { PricingViewTracker } from '@/components/analytics/pricing-view-tracker';

export const metadata: Metadata = {
  title: 'ContextDrop — Shared project memory over remote Streamable HTTP MCP',
  description:
    'Remote Streamable HTTP MCP shared project memory layer (https://mcp.usecontextdrop.com/mcp) for Cursor, Claude, ChatGPT, and Grok Build. Stop repeating yourself across sessions.',
  alternates: {
    canonical: '/'
  },
  openGraph: {
    title: 'ContextDrop — Shared project memory over remote Streamable HTTP MCP',
    description:
      'Shared project memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp) for Cursor, Claude, ChatGPT, and Grok Build.',
    url: 'https://usecontextdrop.com'
  },
  twitter: {
    title: 'ContextDrop — Shared project memory over remote Streamable HTTP MCP',
    description:
      'Shared project memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp) for Cursor, Claude, ChatGPT, and Grok Build.'
  }
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://usecontextdrop.com/#organization',
      name: 'ContextDrop',
      url: 'https://usecontextdrop.com'
    },
    {
      '@type': 'WebSite',
      '@id': 'https://usecontextdrop.com/#website',
      name: 'ContextDrop',
      url: 'https://usecontextdrop.com',
      publisher: {
        '@id': 'https://usecontextdrop.com/#organization'
      }
    },
    {
      '@type': 'SoftwareApplication',
      '@id': 'https://usecontextdrop.com/#software',
      name: 'ContextDrop',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Cross-platform',
      url: 'https://usecontextdrop.com',
      description:
        'Shared project memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp). Stop repeating yourself across Cursor, Claude, ChatGPT, and Grok Build.',
      offers: [
        {
          '@type': 'Offer',
          name: 'Free',
          price: '0',
          priceCurrency: 'USD'
        },
        {
          '@type': 'Offer',
          name: 'ContextDrop Pro',
          price: '9',
          priceCurrency: 'USD'
        }
      ]
    }
  ]
};

export default function Home() {
  return (
    <main className='min-h-screen'>
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Header />

      {/* ───────────── HERO ───────────── */}
      <section className='container mx-auto px-6 py-12 sm:py-16'>
        <div className='mx-auto max-w-6xl'>
          <CrossClientHandoffHero />
        </div>
      </section>

      {/* ───────────── HOW IT WORKS (COMPACT 3-COLUMN FLOW) ───────────── */}
      <section
        id='features'
        className='container mx-auto px-6 py-14 md:py-16'>
        <div
          id='how-it-works'
          className='mx-auto max-w-6xl'>
          <div className='max-w-2xl'>
            <p className='mb-3 font-mono text-xs font-medium uppercase tracking-wider text-zinc-400'>
              How It Works
            </p>
            <h2 className='text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl'>
              Set up once. Keep every client in sync.
            </h2>
          </div>

          <div className='mt-8 grid divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-950 md:grid-cols-3 md:divide-x md:divide-y-0'>
            <div className='p-6'>
              <div className='font-mono text-xs text-zinc-400'>01</div>
              <h3 className='mt-2 text-lg font-semibold text-zinc-100'>
                Create Workspace
              </h3>
              <p className='mt-2 text-sm leading-6 text-zinc-400'>
                Group your project&apos;s architecture, decisions, and
                conventions into one dedicated workspace.
              </p>
            </div>

            <div className='p-6'>
              <div className='font-mono text-xs text-zinc-400'>02</div>
              <h3 className='mt-2 text-lg font-semibold text-zinc-100'>
                Save &amp; Recall via MCP
              </h3>
              <p className='mt-2 text-sm leading-6 text-zinc-400'>
                Assistants write and update durable decisions directly with{' '}
                <code className='font-mono text-xs text-zinc-200'>
                  save_memory
                </code>{' '}
                and{' '}
                <code className='font-mono text-xs text-zinc-200'>
                  get_project_context
                </code>
                .
              </p>
            </div>

            <div className='p-6'>
              <div className='font-mono text-xs text-zinc-400'>03</div>
              <h3 className='mt-2 text-lg font-semibold text-zinc-100'>
                Connect Any Client
              </h3>
              <p className='mt-2 text-sm leading-6 text-zinc-400'>
                Point Cursor, Claude, ChatGPT, or Grok Build to{' '}
                <code className='font-mono text-xs text-zinc-200'>
                  https://mcp.usecontextdrop.com/mcp
                </code>
                .
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── NEW: YOUR AI SAVES AS YOU WORK ───────────── */}
      <section
        id='auto-save'
        className='container mx-auto px-6 py-14 md:py-16'>
        <div className='mx-auto max-w-6xl'>
          <div className='grid gap-12 lg:grid-cols-2 lg:items-center'>
            <div>
              <p className='mb-4 text-sm font-medium uppercase tracking-wider text-primary'>
                Hands-free memory
              </p>

              <h2 className='text-4xl font-bold tracking-tight sm:text-5xl'>
                No copy-pasting.
                <span className='block text-muted-foreground'>
                  Your AI writes its own memory.
                </span>
              </h2>

              <p className='mt-6 max-w-xl text-lg leading-8 text-muted-foreground'>
                When you settle on a decision, your assistant can save it to
                ContextDrop. When something changes, it updates the memory
                instead of piling up duplicates. Next session, it already knows.
              </p>
            </div>

            {/* Example conversation (illustrative) */}
            <div className='rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl'>
              <div className='mb-4 flex items-center justify-between'>
                <div className='flex items-center gap-2'>
                  <Sparkles className='h-4 w-4 text-primary' />
                  <span className='text-sm font-medium'>Example</span>
                </div>
                <span className='text-xs text-muted-foreground'>
                  Cursor + ContextDrop
                </span>
              </div>

              <div className='space-y-3 text-sm'>
                <div className='rounded-lg border border-zinc-800 p-3'>
                  <p className='text-xs text-muted-foreground'>You</p>
                  <p className='mt-1'>
                    Let&apos;s use Supabase RLS for tenant isolation.
                  </p>
                </div>

                <div className='rounded-lg border border-primary/20 bg-primary/5 p-3'>
                  <p className='text-xs text-primary'>Assistant</p>
                  <p className='mt-1'>
                    Done. Saved to your project memory as a Decision.
                  </p>
                </div>

                <div className='flex items-center gap-3 py-1'>
                  <div className='h-px flex-1 bg-zinc-800' />
                  <span className='text-xs text-muted-foreground'>
                    Next day, new session
                  </span>
                  <div className='h-px flex-1 bg-zinc-800' />
                </div>

                <div className='rounded-lg border border-zinc-800 p-3'>
                  <p className='text-xs text-muted-foreground'>You</p>
                  <p className='mt-1'>Add the invoices table.</p>
                </div>

                <div className='rounded-lg border border-primary/20 bg-primary/5 p-3'>
                  <p className='text-xs text-primary'>Assistant</p>
                  <p className='mt-1'>
                    Adding it with RLS policies, following your tenant isolation
                    decision.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── DRIFT VS. SYNC INSPECTOR ───────────── */}
      <section
        id='compare'
        className='container mx-auto px-6 py-14 md:py-16'>
        <div className='mx-auto max-w-6xl'>
          <div className='max-w-3xl'>
            <p className='mb-4 font-mono text-xs font-medium uppercase tracking-wider text-zinc-400'>
              Compared to files
            </p>

            <h2 className='text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl'>
              See the drift before it happens.
            </h2>

            <p className='mt-4 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg'>
              Static files stay in one repo while ContextDrop stays synced across
              tools.
            </p>
          </div>

          <DriftSyncInspector />

          <p className='mt-6 text-sm text-zinc-400'>
            Already have a CLAUDE.md? Keep it. ContextDrop works alongside it.
          </p>
        </div>
      </section>

      {/* ───────────── SCOPED SESSIONS PREVIEW ───────────── */}
      <section className='container mx-auto px-6 py-10 md:py-12'>
        <SessionNoiseFilter />
      </section>

      {/* ───────────── PRICING ───────────── */}
      <section
        id='pricing'
        className='container mx-auto px-6 py-14 md:py-16'>
        <PricingViewTracker
          location='landing_plans'
          targetId='pricing'
        />
        <div className='mx-auto max-w-6xl'>
          <div className='mx-auto max-w-3xl text-center'>
            <p className='mb-4 text-sm font-medium uppercase tracking-wider text-primary'>
              Plans
            </p>
            <h2 className='text-4xl font-bold tracking-tight sm:text-5xl'>
              Start free. Upgrade when you need more.
            </h2>
            <p className='mt-5 text-lg text-muted-foreground'>
              Core features and supported AI clients are available on both
              plans. Pro subscriptions renew monthly and can be canceled through
              Paddle.
            </p>
          </div>

          <div className='mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2'>
            <Card className='border-zinc-800 bg-zinc-950/50'>
              <CardHeader>
                <CardTitle className='text-2xl'>Free</CardTitle>
                <p className='text-3xl font-bold'>$0</p>
                <p className='text-sm text-muted-foreground'>No subscription</p>
              </CardHeader>
              <CardContent>
                <ul className='space-y-3 text-sm text-muted-foreground'>
                  <li>1 workspace</li>
                  <li>Up to 2 connected AI clients</li>
                  <li>Up to 50 memory blocks</li>
                  <li>10 included AI optimizations</li>
                </ul>
                <div className='mt-6'>
                  <Button variant='outline' asChild>
                    <Link href='/signup'>Start Free</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className='border-primary/50 bg-zinc-950/70'>
              <CardHeader>
                <CardTitle className='text-2xl'>ContextDrop Pro</CardTitle>
                <p className='text-3xl font-bold'>
                  $9
                  <span className='text-base font-normal text-muted-foreground'>
                    /month
                  </span>
                </p>
                <p className='text-sm text-muted-foreground'>
                  Billed monthly. Applicable taxes are shown at checkout.
                </p>
              </CardHeader>
              <CardContent>
                <ul className='space-y-3 text-sm text-muted-foreground'>
                  <li>Up to 5 workspaces</li>
                  <li>Up to 5 connected AI clients</li>
                  <li>Up to 500 memory blocks</li>
                  <li>100 AI optimizations per month</li>
                </ul>
                {/* TODO: point this at your upgrade/checkout flow if you have a direct link */}
                <div className='mt-6'>
                  <LoginBtn>
                    <Button>Get Started</Button>
                  </LoginBtn>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* TODO: confirm this wording matches what an "AI optimization" actually does */}
          <p className='mx-auto mt-8 max-w-2xl text-center text-sm text-muted-foreground'>
            AI optimizations: when ContextDrop uses AI to clean up and structure
            your memories into AI-ready context.
          </p>
        </div>
      </section>

      {/* ───────────── FINAL CTA ───────────── */}
      <section className='relative overflow-hidden px-6 py-16 md:py-20'>
        {/* Ambient glow */}
        <div className='pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[500px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/5 blur-3xl' />

        <div className='relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950 px-6 py-20 text-center sm:px-12'>
          {/* Decorative grid */}
          <div className='pointer-events-none absolute inset-0 -z-0 opacity-20'>
            <div
              className='absolute inset-0'
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
                maskImage:
                  'linear-gradient(to bottom, transparent, black 30%, black 70%, transparent)'
              }}
            />
          </div>

          {/* Content */}
          <div className='relative z-10 mx-auto max-w-3xl'>
            <div className='mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/10'>
              <Sparkles className='h-6 w-6 text-primary' />
            </div>

            <p className='mb-4 text-sm font-medium uppercase tracking-[0.2em] text-primary'>
              Get Started
            </p>

            <h2 className='text-4xl font-bold tracking-tight sm:text-6xl'>
              Give Your AI
              <span className='block text-primary'>the context it needs.</span>
            </h2>

            <p className='mx-auto mt-6 max-w-2xl text-lg leading-8 text-muted-foreground'>
              Set up your project memory once, connect Cursor or Claude through
              MCP, and stop re-explaining your project every session.
            </p>

            <div className='mt-10 flex flex-col justify-center gap-3 sm:flex-row'>
              <LoginBtn>
                <Button
                  size='lg'
                  className='min-w-32'>
                  Start Free
                </Button>
              </LoginBtn>

              <Button
                size='lg'
                variant='outline'
                asChild
                className='min-w-32'>
                <Link href='/demo'>View Demo</Link>
              </Button>
            </div>

            <div className='mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground'>
              <span className='flex items-center gap-2'>
                <span className='h-1.5 w-1.5 rounded-full bg-primary' />
                Persistent project memory
              </span>

              <span className='flex items-center gap-2'>
                <span className='h-1.5 w-1.5 rounded-full bg-primary' />
                Cursor & Claude
              </span>

              <span className='flex items-center gap-2'>
                <span className='h-1.5 w-1.5 rounded-full bg-primary' />
                MCP powered
              </span>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
