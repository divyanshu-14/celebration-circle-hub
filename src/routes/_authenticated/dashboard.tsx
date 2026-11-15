import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, MapPin, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, StatCard, EmptyState } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { meQuery, notificationsQuery, partiesQuery, type Party } from "@/lib/party-data";
import { formatDateTime, formatMoney, formatRelative } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Confetti HQ" },
      { name: "description", content: "Your parties, review queue and latest updates." },
      { property: "og:title", content: "Dashboard — Confetti HQ" },
      { property: "og:description", content: "Your parties, review queue and latest updates." },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(partiesQuery()),
      context.queryClient.ensureQueryData(notificationsQuery()),
    ]),
  component: Dashboard,
});

function PartyRowLink({ party, showHost }: { party: Party; showHost: boolean }) {
  return (
    <Link
      to="/parties/$partyId"
      params={{ partyId: party.id }}
      className="flex flex-col gap-2 rounded-xl border-2 border-transparent p-3 transition-colors hover:border-ink hover:bg-muted sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <p className="truncate font-semibold">{party.title}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" />{formatDateTime(party.event_date)}</span>
          <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{party.venue}</span>
          {showHost && <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{party.owner?.full_name}</span>}
        </p>
      </div>
      <StatusBadge status={party.status} />
    </Link>
  );
}

function Dashboard() {
  const { data: me } = useSuspenseQuery(meQuery());
  const { data: parties } = useSuspenseQuery(partiesQuery());
  const { data: notifications } = useSuspenseQuery(notificationsQuery());
  const isAdmin = !!me?.isAdmin;
  const now = Date.now();

  const scope = isAdmin ? parties : parties.filter((p) => p.owner_id === me?.id);
  const pending = scope.filter((p) => p.status === "pending");
  const upcoming = scope.filter((p) => p.status === "approved" && new Date(p.event_date).getTime() > now);
  const completed = scope.filter((p) => p.status === "completed");
  const approvedBudget = scope
    .filter((p) => p.status === "approved" || p.status === "completed")
    .reduce((sum, p) => sum + Number(p.budget), 0);
  const drafts = scope.filter((p) => p.status === "draft" || p.status === "rejected");

  return (
    <>
      <PageHeader
        eyebrow={isAdmin ? "Admin dashboard" : "Your dashboard"}
        title={<>Hey {me?.fullName.split(" ")[0]} 🎉</>}
        description={isAdmin ? "Here's everything happening across all parties." : "Here's where your parties stand."}
        actions={
          <Button asChild variant="festive">
            <Link to="/parties/new"><Plus /> Plan a party</Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Awaiting review" value={pending.length} tone="gold" />
        <StatCard label="Upcoming approved" value={upcoming.length} tone="pink" />
        <StatCard label="Completed" value={completed.length} tone="plum" />
        <StatCard label="Approved budget" value={formatMoney(approvedBudget)} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card-pop p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-extrabold">{isAdmin ? "Review queue" : "Needs your attention"}</h2>
            <Link to="/parties" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              All parties <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {(isAdmin ? pending : [...pending, ...drafts]).length === 0 ? (
            <EmptyState
              title={isAdmin ? "Nothing to review" : "All caught up"}
              body={isAdmin ? "New party requests will show up here." : "Drafts and declined parties will show up here."}
            />
          ) : (
            <div className="grid gap-1">
              {(isAdmin ? pending : [...pending, ...drafts]).slice(0, 6).map((p) => (
                <PartyRowLink key={p.id} party={p} showHost={isAdmin} />
              ))}
            </div>
          )}
        </section>

        <section className="card-pop p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-extrabold">Latest updates</h2>
            <Link to="/notifications" className="text-sm font-semibold text-primary hover:underline">See all</Link>
          </div>
          {notifications.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No updates yet.</p>
          ) : (
            <ul className="grid gap-3">
              {notifications.slice(0, 5).map((n) => (
                <li key={n.id} className="flex gap-3">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border border-ink ${n.is_read ? "bg-muted" : "bg-primary"}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{n.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{n.body} · {formatRelative(n.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-6 card-pop p-5">
        <h2 className="mb-3 text-xl font-extrabold">Coming up</h2>
        {upcoming.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">No approved parties on the calendar yet.</p>
        ) : (
          <div className="grid gap-1">
            {upcoming.slice(0, 5).map((p) => (
              <PartyRowLink key={p.id} party={p} showHost={isAdmin} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
