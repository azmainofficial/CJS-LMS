import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Fredoka, Noto_Sans_Bengali, Nunito } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { AppProviders } from "@/components/game/app-providers";
import { SiteHeader } from "@/components/layout/site-header";
import { cn } from "@/lib/utils";
import "./globals.css";

// Display font for headings, chapter badges, and tactile arcade CTA labels.
const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
  display: "swap",
});

// Playful rounded Latin body font for English.
// Subset weights to keep the payload small on slow connections.
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

// Bengali-capable font so BN text renders beautifully on every device.
// `preload: false` keeps its weight off English-only first loads (it still
// swaps in with `display: swap` whenever Bengali glyphs are rendered).
const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "700"],
  variable: "--font-bengali",
  display: "swap",
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  const title = t("title");
  return {
    // Page-level titles render as "<page> · Creative Juniors LMS".
    title: { default: title, template: `%s · ${title}` },
    description: t("description"),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      dir="ltr"
      className={cn(fredoka.variable, nunito.variable, notoSansBengali.variable)}
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <NextIntlClientProvider>
          <AppProviders>
            <div className="flex min-h-screen flex-col">
              <SiteHeader />
              <main className="flex flex-1 flex-col">{children}</main>
            </div>
          </AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
