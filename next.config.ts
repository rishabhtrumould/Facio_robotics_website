import type { NextConfig } from "next";

// Private founder dashboard (separate Vercel project, repo rishabhtrumould/facio-dashboard).
// It handles its own Google sign-in; this site only forwards /dashboard to it.
const DASHBOARD = "https://facio-dashboard-psi.vercel.app";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/facio/home.html" },
        { source: "/dashboard", destination: `${DASHBOARD}/dashboard` },
        { source: "/dashboard/:path*", destination: `${DASHBOARD}/dashboard/:path*` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
