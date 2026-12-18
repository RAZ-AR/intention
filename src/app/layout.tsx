import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { TmaProvider } from "@/components/TmaProvider";
import { TopBar } from "@/components/TopBar";
import { BottomNav } from "@/components/BottomNav";
import { LocaleProvider } from "@/lib/i18n/LocaleProvider";
import { getServerLocale, hasSavedLocale } from "@/lib/i18n/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "intention — meetups with a clear intention",
  description:
    "Spontaneous meetups with clear intentions, hard stops and a selection deadline.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "intention",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#f4edee",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, savedLocale] = await Promise.all([
    getServerLocale(),
    hasSavedLocale(),
  ]);

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Onest:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen text-[#17131a] antialiased">
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        <LocaleProvider initialLocale={locale} savedLocale={savedLocale}>
          <TmaProvider>
            <TopBar />
            <main className="mx-auto min-h-[calc(100dvh-8rem)] max-w-md px-4 pb-28 pt-2">
              {children}
            </main>
            <BottomNav />
          </TmaProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
