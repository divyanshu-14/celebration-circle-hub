import { Link } from "@tanstack/react-router";
import { PartyPopper } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className, to = "/" }: { className?: string; to?: "/" | "/dashboard" }) {
  return (
    <Link to={to} className={cn("inline-flex items-center gap-2 font-display text-xl font-extrabold", className)}>
      <span className="grid h-9 w-9 place-items-center rounded-xl border-2 border-ink bg-festive text-primary-foreground shadow-pop-sm">
        <PartyPopper className="h-5 w-5" />
      </span>
      Confetti HQ
    </Link>
  );
}
