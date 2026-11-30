import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, alternates: { languages: { el: `${SITE_URL}/el` } } },
    { url: `${SITE_URL}/el`, alternates: { languages: { en: `${SITE_URL}/` } } },
    { url: `${SITE_URL}/demo` },
  ];
}
