import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // не создавать AGENTS.md при каждом `next dev`
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
