import type { Metadata } from "next";
import { KioskDemo } from "@/components/demo/KioskDemo";

export const metadata: Metadata = {
  title: "Try Innometrics smartglasses | Interactive demo",
  description: "Interactive demo: see what guests see and hear through Innometrics smartglasses.",
  openGraph: { images: ["/og-image.jpg"] },
};

/**
 * Full-screen demo for tablets (e.g. at the Dubai AI Festival stand).
 * Options in the link:
 *   /demo?lang=el            Greek
 *   /demo?hotel=Grand+Resort  personalises the answers with a hotel name
 */
export default async function DemoPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return <KioskDemo initialLang={sp.lang === "el" ? "el" : "en"} hotel={sp.hotel?.slice(0, 60)} />;
}
