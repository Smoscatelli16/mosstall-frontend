// src/app/layout.tsx
import type { Metadata, Viewport } from "next";
import { Quicksand } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import MandatoryReviewModal from "@/components/MandatoryReviewModal";
import NextTopLoader from 'nextjs-toploader';
import PostHogProvider from "@/providers/PostHogProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { CartProvider } from "@/providers/CartProvider";

const quicksand = Quicksand({
  subsets: ["latin"],
  variable: "--font-quicksand",
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  themeColor: "#1a237e",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Mission Vende",
  description:
    "Tu dinero protegido hasta que recibís el producto. Comprá, vendé y contratá servicios con garantía de confianza en Misiones.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Mission Vende",
  },
  icons: {
    icon: "/iso-color.png",
    apple: "/iso-color.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${quicksand.variable} font-sans antialiased bg-slate-50 text-gray-900 min-h-screen flex flex-col`}
      >
        <NextTopLoader
          color="#1a237e"
          initialPosition={0.08}
          crawlSpeed={200}
          height={4}
          crawl={true}
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow="0 0 10px #1a237e,0 0 5px #1a237e"
          zIndex={1600}
        />

        <ToastProvider>
          <CartProvider>
            <Navbar />
            <MandatoryReviewModal />

            <div className="flex-grow flex flex-col">
              <PostHogProvider>{children}</PostHogProvider>
            </div>

            <Footer />
          </CartProvider>
        </ToastProvider>
      </body>
    </html>
  );
}