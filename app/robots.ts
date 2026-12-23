import { MetadataRoute } from "next";

const CANONICAL_BASE_URL = "https://usecontextdrop.com";

export default function robots(): MetadataRoute.Robots {
  const configured = process.env.NEXT_PUBLIC_BASE_URL;
  const baseUrl =
    configured && configured.startsWith("https://")
      ? configured.replace(/\/+$/, "")
      : CANONICAL_BASE_URL;

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/settings",
        "/settings/*",
        "/dashboard",
        "/dashboard/*",
        "/api/",
        "/auth/*",
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
