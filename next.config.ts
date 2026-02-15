import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.NODE_ENV === "production" ? "/touchwaves" : "",
  assetPrefix: process.env.NODE_ENV === "production" ? "/touchwaves/" : "",
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
