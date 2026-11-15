import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, Plus, Search, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { meQuery, partiesQuery } from "@/lib/party-data";
import { PARTY_STATUSES, STATUS_LABELS, type PartyStatus } from "@/lib/party-workflow";
import { formatDateTime, formatMoney } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/parties/")({
  head: () => ({
    meta: [
      { title: "Parties — Confetti HQ" },
      { name: "description", content: "Search, filter and manage party requests." },
      { property: "og:title", content: "Parties — Confetti HQ" },
      { property: "og:description", content: "Search, filter and manage party requests." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(partiesQuery()),
  component: PartiesPage,
});

type Sort = "soonest" | "latest" | "newest" | "budget";

function PartiesPage() {
  const { data: me } = useSuspenseQuery(meQuery());
  const { data: parties } = useSuspenseQuery(partiesQuery());
  const isAdmin = !!me?.isAdmin;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PartyStatus | "all">("all");
  const [scope, setScope] = useState<"all" | "mine">(isAdmin ? "all" : "mine");
  const [sort, setSort] = useState<Sort>("soonest");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = parties.filter((p) => {
      if (scope === "mine" && p.owner_id !== me?.id) return false;
      if (status !== "all" && p.status !== status) return false;
      if (!term) return true;
      return [p.title, p.venue, p.theme, p.owner?.full_name ?? "", p.owner?.email ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
    const by: Record<Sort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      soonest: (a, b) => a.event_date.localeCompare(b.event_date),
      latest: (a, b) => b.event_date.localeCompare(a.event_date),
      newest: (a, b) => b.created_at.localeCompare(a.created_at),
      budget: (a, b) => Number(b.budget) - Number(a.budget),
    };
    return [...list].sort(by[sort]);
  }, [parties, q, status, scope, sort, me?.id]);

  return (
    <>
      <PageHeader
        eyebrow={isAdmin ? "All parties" : "My parties"}
        title="Parties"
        description={`${filtered.length} of ${parties.length} shown`}
        actions={
          <Button asChild variant="festive">
            <Link to="/parties/new"><Plus /> Plan a party</Link>
          </Button>
        }
      />

      <div className="mb-6 grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isAdmin ? "Search by name, venue, theme or host" : "Search by name, venue or theme"}
            className="pl-10"
            aria-label="Search parties"
          />
        </div>
        <Select value={status} onValueChange={(v) => setStatus(v as PartyStatus | "all")}>
          <SelectTrigger className="h-11 rounded-xl border-2 md:w-44" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {PARTY_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
          <SelectTrigger className="h-11 rounded-xl border-2 md:w-44" aria-label="Sort"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="soonest">Date: soonest</SelectItem>
            <SelectItem value="latest">Date: latest</SelectItem>
            <SelectItem value="newest">Recently created</SelectItem>
            <SelectItem value="budget">Budget: highest</SelectItem>
          </SelectContent>
        </Select>
        {isAdmin && (
          <Select value={scope} onValueChange={(v) => setScope(v as "all" | "mine")}>
            <SelectTrigger className="h-11 rounded-xl border-2 md:w-36" aria-label="Whose parties"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              <SelectItem value="mine">Only mine</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={parties.length === 0 ? "No parties yet" : "No matches"}
          body={parties.length === 0 ? "Plan your first party and send it for review." : "Try a different search or filter."}
          action={
            parties.length === 0 ? (
              <Button asChild><Link to="/parties/new"><Plus /> Plan a party</Link></Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((p) => (
            <Link
              key={p.id}
              to="/parties/$partyId"
              params={{ partyId: p.id }}
              className="group card-pop p-5 transition-transform hover:-translate-y-1 hover:shadow-pop-lg"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-extrabold group-hover:text-primary">{p.title}</h2>
                  {p.theme && <p className="text-sm text-muted-foreground">{p.theme}</p>}
                </div>
                <StatusBadge status={p.status} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" />{formatDateTime(p.event_date)}</div>
                <div className="flex items-center gap-2 truncate"><MapPin className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{p.venue}</span></div>
                <div className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" />{p.guest_count} guests</div>
                <div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-primary" />{formatMoney(Number(p.budget))}</div>
              </dl>
              {isAdmin && (
                <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                  Host: <span className="font-semibold text-foreground">{p.owner?.full_name}</span>
                </p>
              )}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
