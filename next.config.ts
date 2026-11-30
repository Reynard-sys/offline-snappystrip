import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const useCloudflareStaticAssets =
  process.env.NEXT_PUBLIC_USE_CLOUDFLARE_STATIC_ASSETS === "true";

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: {
    // Enable only after the route-scoped Cloudflare asset worker is live.
    // This keeps build-owned media on its original same-origin URL while
    // bypassing Vercel's /_next/image endpoint.
    unoptimized: useCloudflareStaticAssets,
  },
  turbopack: {
    root: projectRoot,
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "snappystrip.app",
          },
        ],
        destination: "https://www.snappystrip.app/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
