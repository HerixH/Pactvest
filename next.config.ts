import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }],
      },
    ];
  },
  serverExternalPackages: ["@prisma/client", "prisma", "@stellar/stellar-sdk", "pg"],
};

export default nextConfig;
