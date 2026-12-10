import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path d="M10 9h12v3H13.5v2.5H20v3h-6.5V20H22v3H10z" className="fill-champagne" />
    </svg>
  );
}

export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={inverted ? "[&>rect]:fill-sidebar-accent" : undefined} />
      <span className="font-display text-[17px] font-bold tracking-tight">{BRAND.name}</span>
    </span>
  );
}
