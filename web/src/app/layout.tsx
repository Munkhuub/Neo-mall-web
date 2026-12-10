import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { AuthInit } from "@/components/common/AuthInit";

// Mongolian needs the Cyrillic Extended subset (Ө, Ү).
const inter = Inter({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-inter" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Neo Mall — Компьютер, гар утас, цахилгаан бараа", template: "%s | Neo Mall" },
  description: "Компьютер, гар утас, таблет, дэлгэц, дагалдах хэрэгсэл болон гэр ахуйн цахилгаан барааг онлайнаар захиалж, QPay, StorePay, Pocket Zero-оор төлөөрэй.",
  openGraph: { siteName: "Neo Mall", locale: "mn_MN", type: "website" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="mn">
      <body className={`${inter.variable} font-[family-name:var(--font-inter)] antialiased bg-gray-50 text-gray-900`}>
        <AuthInit />
        {children}
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
