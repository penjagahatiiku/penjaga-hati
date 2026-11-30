import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import FloatingWhatsApp from "@/components/layout/FloatingWhatsApp";
import { WebProviders } from "@/providers";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://penjaga-hati.com"),
  title: "Penjaga Hati - Kami Siap Hadir Mendampingi Pasien Rumah Sakit",
  description: "Platform penyedia jasa pendamping pasien profesional di rumah sakit yang terpercaya.",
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
      className={`${inter.variable} antialiased`}
    >
      <body
        className="min-h-screen flex flex-col font-sans bg-brand-light text-brand-dark"
        suppressHydrationWarning
      >
        <WebProviders>
          <Toaster position="top-center" richColors />
          {children}
          <FloatingWhatsApp />
        </WebProviders>
      </body>
    </html>
  );
}