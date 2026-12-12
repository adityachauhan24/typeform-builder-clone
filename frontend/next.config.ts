import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    const target =
      process.env.API_PROXY_TARGET ||
      (process.env.NODE_ENV === "development" ? "http://localhost:8000" : null);

    if (!target) return [];

    return [
      {
        source: "/api/:path*",
        destination: `${target.replace(/\/$/, "")}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
