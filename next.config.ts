import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // L'optimiseur Vercel (forfait Hobby) renvoie 402 une fois le quota atteint ; les images sont déjà en WebP.
  images: { unoptimized: true, remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }] },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
