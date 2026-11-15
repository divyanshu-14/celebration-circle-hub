import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format, startOfMonth, subDays } from "date-fns";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, StatCard } from "@/components/app/page-header";
import { partiesQuery } from "@/lib/party-data";
import { PARTY_STATUSES, STATUS_LABELS, type PartyStatus } from "@/lib/party-workflow";
import { formatMoney } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/_admin/reports")({
  head: () => ({
    meta: [
      { title: "Reports — Confetti HQ" },
      { name: "description", content: "Party volume, approval rates and budgets." },
      { property: "og:title", content: "Reports — Confetti HQ" },
      { property: "og:description", content: "Party volume, approval rates and budgets." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(partiesQuery()),
  component: ReportsPage,
});

const STATUS_COLOR: Record<PartyStatus, string> = {
  draft: "var(--status-draft)",
  pending: "var(--status-pending)",
  approved: "var(--status-approved)",
  rejected: "var(--status-rejected)",
  completed: "var(--status-completed)",
  cancelled: "var(--status-cancelled)",
};

type Range = "30" | "90" | "365" | "all";

function ReportsPage() {
  const { data: parties } = useSuspenseQuery(partiesQuery());
  const [range, setRange] = useState<Range>("90");

  const inRange = useMemo(() => {
    if (range === "all") return parties;
    const since = subDays(new Date(), Number(range)).getTime();
    return parties.filter((p) => new Date(p.created_at).getTime() >= since);
  }, [parties, range]);

  const byStatus = PARTY_STATUSES.map((s) => ({
    status: s,
    name: STATUS_LABELS[s],
    value: inRange.filter((p) => p.status === s).length,
  }));
  const count = (s: PartyStatus) => byStatus.find((b) => b.status === s)!.value;
  const decided = count("approved") + count("completed") + count("rejected");
  const approvalRate = decided ? Math.round(((count("approved") + count("completed")) / decided) * 100) : 0;
  const approvedBudget = inRange
    .filter((p) => p.status === "approved" || p.status === "completed")
    .reduce((s, p) => s + Number(p.budget), 0);
  const avgGuests = inRange.length ? Math.round(inRange.reduce((s, p) => s + p.guest_count, 0) / inRange.length) : 0;

  const byMonth = useMemo(() => {
    const map = new Map<string, { key: string; month: string; parties: number; budget: number }>();
    for (const p of inRange) {
      const d = startOfMonth(new Date(p.event_date));
      const key = format(d, "yyyy-MM");
      const row = map.get(key) ?? { key, month: format(d, "MMM yy"), parties: 0, budget: 0 };
      row.parties += 1;
      row.budget += Number(p.budget);
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key)).slice(-12);
  }, [inRange]);

  const topThemes = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of inRange) {
      const t = p.theme.trim();
      if (t) map.set(t, (map.get(t) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [inRange]);

  const exportCsv = () => {
    const header = ["Title", "Host", "Status", "Date", "Venue", "Guests", "Budget", "Theme", "Created"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = inRange.map((p) =>
      [p.title, p.owner?.full_name, STATUS_LABELS[p.status], p.event_date, p.venue, p.guest_count, p.budget, p.theme, p.created_at]
        .map(esc)
        .join(","),
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `party-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Reports"
        description="Based on parties created in the selected period."
        actions={
          <>
            <Select value={range} onValueChange={(v) => setRange(v as Range)}>
              <SelectTrigger className="h-10 w-40 rounded-full border-2 border-ink" aria-label="Period"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
                <SelectItem value="365">Last 12 months</SelectItem>
                <SelectItem value="all">All time</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={exportCsv} disabled={inRange.length === 0}><Download /> Export CSV</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Party requests" value={inRange.length} tone="pink" />
        <StatCard label="Approval rate" value={`${approvalRate}%`} hint={`${decided} decided`} tone="gold" />
        <StatCard label="Approved budget" value={formatMoney(approvedBudget)} tone="plum" />
        <StatCard label="Avg. guests" value={avgGuests} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="card-pop p-5">
          <h2 className="text-xl font-extrabold">Parties by month</h2>
          <p className="text-sm text-muted-foreground">Grouped by party date</p>
          <div className="mt-4 h-72">
            {byMonth.length === 0 ? (
              <p className="py-20 text-center text-sm text-muted-foreground">No data for this period.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byMonth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="var(--muted-foreground)" fontSize={12} />
                  <Tooltip cursor={{ fill: "var(--muted)" }} contentStyle={{ borderRadius: 12, border: "2px solid var(--ink)", background: "var(--card)" }} />
                  <Bar dataKey="parties" fill="var(--primary)" stroke="var(--ink)" strokeWidth={2} radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="card-pop p-5">
          <h2 className="text-xl font-extrabold">By status</h2>
          <div className="mt-2 h-52">
            {inRange.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">No data for this period.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byStatus.filter((b) => b.value > 0)} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} stroke="var(--ink)" strokeWidth={2}>
                    {byStatus.filter((b) => b.value > 0).map((b) => (
                      <Cell key={b.status} fill={STATUS_COLOR[b.status]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: "2px solid var(--ink)", background: "var(--card)" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {byStatus.map((b) => (
              <li key={b.status} className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full border border-ink" style={{ background: STATUS_COLOR[b.status] }} />
                <span className="flex-1">{b.name}</span>
                <span className="font-bold">{b.value}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-6 card-pop p-5">
        <h2 className="text-xl font-extrabold">Popular themes</h2>
        {topThemes.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No themes recorded yet.</p>
        ) : (
          <ol className="mt-3 grid gap-2">
            {topThemes.map(([theme, n], i) => (
              <li key={theme} className="flex items-center gap-3">
                <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-ink bg-accent text-xs font-bold">{i + 1}</span>
                <span className="flex-1 font-semibold">{theme}</span>
                <span className="text-sm text-muted-foreground">{n} {n === 1 ? "party" : "parties"}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
