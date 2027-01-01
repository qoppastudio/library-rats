import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-primary" />
      <path
        d="M32 21c-4-3.2-9.5-4.5-16-4v27c6.5-.5 12 .8 16 4 4-3.2 9.5-4.5 16-4V17c-6.5-.5-12 .8-16 4z"
        className="fill-primary-foreground"
      />
      <path d="M32 21v27" className="stroke-primary" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="46" cy="18" r="7" className="fill-highlight" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-2xl font-semibold tracking-tight text-foreground">
        Library Rats
      </span>
    </span>
  );
}
