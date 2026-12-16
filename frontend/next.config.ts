import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:8000";
    return {
      afterFiles: [
        { source: "/api/:path*", destination: backendUrl + "/api/:path*" },
      ],
      fallback: [
        { source: "/assets/:path*", destination: backendUrl + "/assets/:path*" },
      ],
    };
  },
};
export default nextConfig;
