import type { NextConfig } from "next";
import path from "path";

// Origin Supabase mengikuti environment build. Tanpa ini preview staging
// memuat bundle staging tetapi CSP hanya mengizinkan produksi, sehingga
// pemeriksaan sesi di browser gagal dan halaman booking mental ke dashboard.
const supabaseUrl = new URL(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://ycywlgkzxbfplnceqqxr.supabase.co",
);
const supabaseOrigin = supabaseUrl.origin;
const supabaseSocketOrigin = `wss://${supabaseUrl.host}`;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Kamus status bersama (PR-21) berupa sumber TS di packages/utils.
  transpilePackages: ["@penjaga-hati/utils"],
  async headers() {
    return [{
      source: "/_next/static/:path*",
      headers: [
        { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      ],
    }, {
      // Halaman statis publik (landing, auth): TTL pendek eksplisit.
      // Tanpa ini, OpenNext/Cloudflare memakai s-maxage=31536000 (1 tahun)
      // untuk HTML prerender — tab lama menahan Server Action ID basi
      // pasca-deploy dan jatuh ke error boundary. Aset statis tetap immutable.
      source: "/:path((?!api/|_next/static|_next/image).*)",
      headers: [
        { key: "Cache-Control", value: "public, max-age=0, s-maxage=60, stale-while-revalidate=300" },
      ],
    }, {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Content-Security-Policy", value: `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; frame-src https://www.openstreetmap.org; form-action 'self'; upgrade-insecure-requests; script-src 'self' 'unsafe-inline' ${supabaseOrigin}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: ${supabaseOrigin} https://lh3.googleusercontent.com; font-src 'self' data:; connect-src 'self' ${supabaseOrigin} ${supabaseSocketOrigin} https://*.ingest.de.sentry.io https://*.ingest.us.sentry.io` },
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
        hostname: supabaseUrl.hostname,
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

export default nextConfig;
