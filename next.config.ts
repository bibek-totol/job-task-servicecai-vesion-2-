import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  compress: true,
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    optimizePackageImports: ["@/components/icons"],
  },
  async redirects() {
    return [
      { source: "/about-us", destination: "/about", statusCode: 301 },
      { source: "/career", destination: "/careers", statusCode: 301 },
      { source: "/contact-us", destination: "/contact", statusCode: 301 },
    ];
  },
};

export default nextConfig;
