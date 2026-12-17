import './globals.css';
import { Inter } from 'next/font/google';
import { Toaster } from 'sonner';
import type { Metadata } from 'next';
import PostHogProvider from '@/components/analytics/posthog-provider';
import { createClient } from '@/lib/supabase/server';

const inter = Inter({ subsets: ['latin'] });

export default async function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    userId = null;
  }

  return (
    <html
      lang='en'
      suppressHydrationWarning>
      <body className={inter.className}>
        <PostHogProvider userId={userId}>{children}</PostHogProvider>
        <Toaster richColors />
      </body>
    </html>
  );
}

const configuredBaseUrl = process.env.NEXT_PUBLIC_BASE_URL;
const baseUrl =
  configuredBaseUrl && configuredBaseUrl.startsWith('https://')
    ? configuredBaseUrl.replace(/\/+$/, '')
    : 'https://usecontextdrop.com';
const title = "ContextDrop";
const description =
  "Shared workspace memory over remote Streamable HTTP MCP (https://mcp.usecontextdrop.com/mcp) to prevent .cursorrules and CLAUDE.md drift across Cursor, Claude, and other MCP clients.";
const socialImage = "/og-image.png";

export const metadata: Metadata = {
  metadataBase: new URL(
    baseUrl
  ),

  applicationName: 'ContextDrop',
  title: { default: title, template: `%s | ${title}` },
  category: 'Developer Tools',

  description,

  keywords: [
    'ContextDrop',
    'MCP',
    'Streamable HTTP MCP',
    'Model Context Protocol',
    'Cursor',
    'Claude',
    '.cursorrules',
    'CLAUDE.md',
    'Shared Workspace Memory',
    'AI Developer Tools',
    'ChatGPT',
    'Gemini'
  ],

  authors: [
  {
    name: "Bharath Kumar",
    url: "https://github.com/bharathkumarsaravanan",
  },
],

  creator: 'Bharath Kumar',

  openGraph: {
    title,
    description,

    url: baseUrl,

    siteName: title,

    locale: 'en_US',

    type: 'website',

    images: [
      { url: socialImage, width: 1200, height: 630, alt: title }
    ]
  },

  twitter: {
    card: 'summary_large_image',

    title: title,

    description,

    images: [socialImage],
  },

icons: {
  icon: '/icon.svg',
  shortcut: '/icon.svg',
  apple: '/icon.svg',
},
  robots: { index: true, follow: true },
};
