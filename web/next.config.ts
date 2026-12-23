import type { NextConfig } from "next";
import { API_URL } from "./lib/api-url";

const nextConfig: NextConfig = {
  rewrites: () => [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }],
  experimental: {
    // An AI reply can take longer than the default 30 seconds.
    proxyTimeout: 120_000,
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

export default nextConfig;
