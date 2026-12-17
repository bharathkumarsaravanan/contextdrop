import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [
          {
            type: "header",
            key: "x-forwarded-proto",
            value: "http",
          },
          {
            type: "host",
            value: "usecontextdrop.com",
          },
        ],
        destination: "https://usecontextdrop.com/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "www.usecontextdrop.com",
          },
        ],
        destination: "https://usecontextdrop.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
