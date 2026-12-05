import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { TmaProvider } from "@/components/TmaProvider";
import { TopBar } from "@/components/TopBar";
import { BottomNav } from "@/components/BottomNav";
import "./globals.css";

export const metadata: Metadata = {
  title: "intention — Быстрые конфиденциальные встречи",
  description:
    "Спонтанные знакомства с чёткими намерениями, стопами, дедлайном выбора и исчезающими чатами.",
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
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen text-[#111113] antialiased">
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        <TmaProvider>
          <TopBar />
          <main className="mx-auto min-h-[calc(100dvh-8rem)] max-w-md px-4 pb-28 pt-2">
            {children}
          </main>
          <BottomNav />
        </TmaProvider>
      </body>
    </html>
  );
}
