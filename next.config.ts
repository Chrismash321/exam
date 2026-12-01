import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here
   * Cache Components + partial prerendering are disabled intentionally:
   * ExamForge pages read auth cookies + live DB per request, which can't
   * be prerendered statically. Without this, Next logs scary
   * "encountered runtime data during prerendering" errors on every page.
   */
  cacheComponents: false,
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
