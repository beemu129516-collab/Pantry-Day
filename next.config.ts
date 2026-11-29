import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(process.cwd(), "../.."),
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
