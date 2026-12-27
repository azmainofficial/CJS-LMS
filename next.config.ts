import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const isProd = process.env.NODE_ENV === "production";

const cspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self' https://accounts.google.com",
  "img-src 'self' data: blob: https://*.supabase.co https://*.r2.cloudflarestorage.com https://i.ytimg.com https://lh3.googleusercontent.com",
  "media-src 'self' blob: https://*.supabase.co https://*.r2.cloudflarestorage.com",
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
  // Next.js hydration & YouTube IFrame API require inline script + ytimg/youtube.
  // React / Next.js dev mode also requires 'unsafe-eval' for callstack reconstruction;
  // production stays strict without 'unsafe-eval'.
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://www.youtube.com https://s.ytimg.com`,
  "style-src 'self' 'unsafe-inline'",
  `connect-src 'self' data: blob:${isProd ? "" : " ws: wss:"} https://*.supabase.co https://*.r2.cloudflarestorage.com`,
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  { key: "Content-Security-Policy", value: cspDirectives },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      // v2.2 (docs/11): public token/serial pages must never leak the URL via
      // Referer or be indexed. These more specific rules override the global
      // Referrer-Policy above (later entries win for the same header key).
      {
        source: "/report/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      {
        source: "/verify/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
