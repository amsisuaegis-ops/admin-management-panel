import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  ...(isGitHubPages ? { basePath: "/admin-management-panel" } : {}),
  images: {
    unoptimized: true
  }
};

export default nextConfig;
