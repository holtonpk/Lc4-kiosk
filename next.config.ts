import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // A photo's address changes whenever the photo is replaced, so an
    // optimized copy can be kept for a year instead of the default 4 hours.
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
    ],
  },
};

export default nextConfig;
