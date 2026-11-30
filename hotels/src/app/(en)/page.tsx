import { en } from "@/content/en";
import { Landing } from "@/components/landing/Landing";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(en, "/");

export default function Page() {
  return <Landing t={en} />;
}
