import type { Metadata } from "next";
import type { Dict } from "@/content/en";
import { SITE_URL } from "./config";

export function pageMetadata(t: Dict, path: string): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    title: t.meta.title,
    description: t.meta.description,
    alternates: { canonical: path, languages: { en: "/", el: "/el" } },
    openGraph: {
      type: "website",
      url: path,
      siteName: "Innometrics",
      title: t.meta.title,
      description: t.meta.description,
      locale: t.lang === "el" ? "el_GR" : "en_US",
      images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Innometrics smartglasses for hotels" }],
    },
    twitter: { card: "summary_large_image", title: t.meta.title, description: t.meta.description, images: ["/og-image.jpg"] },
    icons: { icon: "/brand/im-logo.jpg", apple: "/brand/im-logo.jpg" },
  };
}
