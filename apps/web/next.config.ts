import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@leadbox/shared"],
  output: "standalone",
};

export default nextConfig;
