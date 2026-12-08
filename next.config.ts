import type { NextConfig } from "next";

// PAGES=1 — статическая сборка для GitHub Pages (сайт в подпапке /legal-lego).
const pages = process.env.PAGES === "1";

const config: NextConfig = {
  reactStrictMode: true,
  // не создавать AGENTS.md при каждом `next dev`
  agentRules: false,
  experimental: { agentUpgrade: false },
  ...(pages && {
    output: "export",
    basePath: "/legal-lego",
    trailingSlash: true,
    images: { unoptimized: true },
  }),
};

export default config;
