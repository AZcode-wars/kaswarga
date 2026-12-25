import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import StagingBadge from "@/components/StagingBadge";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

const ibmPlexSans = IBM_Plex_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-ibm-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KasWarga — Jimpitan Digital RT",
  description:
    "Sistem kas jimpitan warga berbasis QR statis, QRIS dinamis, dan buku kas transparan.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0F172A",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${ibmPlexSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-950 font-sans">
        <ServiceWorkerRegister />
        <StagingBadge />
        {children}
      </body>
    </html>
  );
}
