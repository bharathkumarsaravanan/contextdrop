import { MetadataRoute } from 'next';

const CANONICAL_BASE_URL = 'https://usecontextdrop.com';

export default function sitemap(): MetadataRoute.Sitemap {
  const configured = process.env.NEXT_PUBLIC_BASE_URL;
  const baseUrl =
    configured && configured.startsWith('https://')
      ? configured.replace(/\/+$/, '')
      : CANONICAL_BASE_URL;

  const now = new Date();

  return [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1
    },
    {
      url: `${baseUrl}/demo`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8
    },
    {
      url: `${baseUrl}/docs/mcp`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9
    },
    {
      url: `${baseUrl}/docs/mcp/cursor`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9
    },
    {
      url: `${baseUrl}/docs/mcp/claude`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8
    },
    {
      url: `${baseUrl}/docs/mcp/chatgpt`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7
    },
    {
      url: `${baseUrl}/docs/mcp/gemini`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7
    },
    {
      url: `${baseUrl}/docs/mcp/grok-build`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8
    },
    {
      url: `${baseUrl}/docs/oauth-401-retry-loop`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6
    },
    { url: `${baseUrl}/privacy`, priority: 0.5 },
    { url: `${baseUrl}/terms`, priority: 0.5 },
    { url: `${baseUrl}/contact`, priority: 0.5 },
    { url: `${baseUrl}/refund-policy`, priority: 0.5 }
  ];
}
