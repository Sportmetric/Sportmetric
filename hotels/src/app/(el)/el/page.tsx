import { el } from "@/content/el";
import { Landing } from "@/components/landing/Landing";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(el, "/el");

export default function Page() {
  return <Landing t={el} />;
}
