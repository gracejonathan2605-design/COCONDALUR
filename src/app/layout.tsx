import type { Metadata } from "next";
import "./globals.css";
import { SITE } from "@/lib/site";
import { CartProvider } from "@/components/cart-context";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.baseUrl),
  title: { default: "COCON d’ALUR — Parapharmacie et centre de bien-être à Yaoundé", template: "%s | COCON d’ALUR" },
  description: `${SITE.signature} Parapharmacie, soins et massages, consultations à Yaoundé (Ahala – Barrière).`,
  openGraph: { type: "website", locale: "fr_CM", siteName: SITE.name, title: SITE.name, description: SITE.signature, images: ["/cocon-hero.webp"] },
  twitter: { card: "summary_large_image", title: SITE.name, description: SITE.signature, images: ["/cocon-hero.webp"] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className="antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Inter:wght@400;500;600&display=swap" />
      </head>
      <body className="min-h-screen">
        <CartProvider>
          <Header />
          <main>{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
