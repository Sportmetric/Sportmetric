import "../fonts";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import { SITE_URL } from "@/lib/config";

export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };

export const viewport: Viewport = { themeColor: "#0B1033", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="el">
      <body>{children}</body>
    </html>
  );
}
