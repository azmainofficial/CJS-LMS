import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Cache Components is intentionally off for v1: the app is fully dynamic
  // (cookie-based EN/BN locale, Auth.js session) and next-intl is not yet
  // reliable with `cacheComponents`. Revisit in a later phase.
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
