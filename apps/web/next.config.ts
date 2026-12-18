import type { NextConfig } from "next";
import path from "path";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Content-Security-Policy", value: "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests; script-src 'self' 'unsafe-inline' https://ycywlgkzxbfplnceqqxr.supabase.co; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://ycywlgkzxbfplnceqqxr.supabase.co https://lh3.googleusercontent.com; font-src 'self' data:; connect-src 'self' https://ycywlgkzxbfplnceqqxr.supabase.co wss://ycywlgkzxbfplnceqqxr.supabase.co https://*.ingest.de.sentry.io https://*.ingest.us.sentry.io" },
      ],
    }];
  },
  // Pin root ke root monorepo agar Turbopack bisa resolve paket Next.js
  // yang di-symlink pnpm ke node_modules/.pnpm di root. Kedua nilai wajib sama.
  // Di Vercel (npm, bukan pnpm), override ini TIDAK dipakai — path default
  // membuat .next di dalam apps/web sehingga deploy menemukannya.
  ...(process.env.VERCEL
    ? {}
    : {
        outputFileTracingRoot: path.join(__dirname, "..", ".."),
        turbopack: {
          root: path.join(__dirname, "..", ".."),
        },
      }),
  images: {
    // OpenNext/Workers: /_next/image gagal fetch ke host sendiri
    // (global_fetch_strictly_public -> "upstream response is invalid"),
    // jadi loader dimatikan. ponytail: kalau butuh resize/WebP, ganti ke
    // loader Cloudflare Images, bukan hidupkan optimizer Next.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ycywlgkzxbfplnceqqxr.supabase.co",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
    ],
  },
};

export default withSentryConfig(nextConfig, {
  org: "rgamerz-work",
  project: "penjaga-hati-web",
  silent: !process.env.CI,
  widenClientFileUpload: true,
});
