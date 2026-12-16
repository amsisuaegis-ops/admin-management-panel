import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  basePath: "/admin-management-panel",
  images: {
    unoptimized: true
  }
};

export default nextConfig;
