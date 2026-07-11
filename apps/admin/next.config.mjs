/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  experimental: {
    outputFileTracingRoot: new URL("../../", import.meta.url).pathname,
  },
  transpilePackages: ["@rasid/ui", "@rasid/i18n", "@rasid/types"],
};

export default nextConfig;
