import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="group flex items-center gap-3" aria-label="Innometrics">
      <Image src="/brand/im-logo.jpg" alt="" width={40} height={40} className="h-9 w-9 rounded-lg ring-1 ring-white/20" priority />
      <span className={`font-display text-[13px] font-bold tracking-[0.28em] ${light ? "text-white" : "text-navy-900"}`}>
        INNOMETRICS
      </span>
    </Link>
  );
}
