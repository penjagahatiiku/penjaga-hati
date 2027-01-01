import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import FloatingWhatsApp from "@/components/layout/FloatingWhatsApp";
import { SkipLink } from "@/components/ui/SkipLink";
import { WebProviders } from "@/providers";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_URL,
  organizationJsonLd,
} from "@/lib/site";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Penjaga Hati | Pendamping Pasien di Rumah Sakit",
    template: "%s | Penjaga Hati",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "Penjaga Hati | Pendamping Pasien di Rumah Sakit",
    description: SITE_DESCRIPTION,
    images: [{ url: SITE_OG_IMAGE, alt: "Logo Penjaga Hati" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Penjaga Hati | Pendamping Pasien di Rumah Sakit",
    description: SITE_DESCRIPTION,
    images: [SITE_OG_IMAGE],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/logo.png", type: "image/png" },
    ],
    apple: "/apple-icon.png",
    shortcut: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${jakarta.variable} antialiased`}
    >
      <body
        className="flex min-h-screen flex-col bg-page font-sans text-ink"
        suppressHydrationWarning
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()) }}
        />
        <WebProviders>
          <SkipLink />
          <Toaster position="top-center" richColors />
          {children}
          <FloatingWhatsApp />
        </WebProviders>
      </body>
    </html>
  );
}