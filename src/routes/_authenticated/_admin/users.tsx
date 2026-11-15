import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, ShieldCheck, ShieldOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/app/page-header";
import { errorMessage, meQuery, membersQuery, partiesQuery } from "@/lib/party-data";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/_admin/users")({
  head: () => ({
    meta: [
      { title: "People — Confetti HQ" },
      { name: "description", content: "Manage who can review and approve parties." },
      { property: "og:title", content: "People — Confetti HQ" },
      { property: "og:description", content: "Manage who can review and approve parties." },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(membersQuery()),
      context.queryClient.ensureQueryData(partiesQuery()),
    ]),
  component: UsersPage,
});

function UsersPage() {
  const queryClient = useQueryClient();
  const { data: me } = useSuspenseQuery(meQuery());
  const { data: members } = useSuspenseQuery(membersQuery());
  const { data: parties } = useSuspenseQuery(partiesQuery());
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const term = q.trim().toLowerCase();
  const list = members.filter((m) => !term || `${m.full_name} ${m.email ?? ""}`.toLowerCase().includes(term));

  const toggleAdmin = async (userId: string, makeAdmin: boolean) => {
    setBusyId(userId);
    const { error } = makeAdmin
      ? await supabase.from("user_roles").insert({ user_id: userId, role: "admin" })
      : await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "admin");
    setBusyId(null);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(makeAdmin ? "Admin access granted." : "Admin access removed.");
    queryClient.invalidateQueries({ queryKey: ["members"] });
  };

  return (
    <>
      <PageHeader eyebrow="Admin" title="People" description={`${members.length} registered`} />
      <div className="relative mb-6 max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" className="pl-10" aria-label="Search people" />
      </div>
      <div className="card-pop divide-y-2 divide-border overflow-hidden p-0">
        {list.map((m) => {
          const hosted = parties.filter((p) => p.owner_id === m.id).length;
          const isMe = m.id === me?.id;
          return (
            <div key={m.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{m.full_name || "Unnamed"}</p>
                  {m.isAdmin ? <Badge variant="admin">Admin</Badge> : <Badge variant="draft">Member</Badge>}
                  {isMe && <span className="text-xs text-muted-foreground">(you)</span>}
                </div>
                <p className="truncate text-sm text-muted-foreground">
                  {m.email} · joined {formatDate(m.created_at)} · {hosted} {hosted === 1 ? "party" : "parties"}
                </p>
              </div>
              {!isMe && (
                <Button
                  size="sm"
                  variant={m.isAdmin ? "outline" : "accent"}
                  disabled={busyId === m.id}
                  onClick={() => toggleAdmin(m.id, !m.isAdmin)}
                >
                  {m.isAdmin ? <><ShieldOff /> Remove admin</> : <><ShieldCheck /> Make admin</>}
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
