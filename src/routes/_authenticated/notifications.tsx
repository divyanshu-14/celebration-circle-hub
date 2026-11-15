import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { errorMessage, meQuery, notificationsQuery } from "@/lib/party-data";
import { formatRelative } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Confetti HQ" },
      { name: "description", content: "Updates on party requests and approvals." },
      { property: "og:title", content: "Notifications — Confetti HQ" },
      { property: "og:description", content: "Updates on party requests and approvals." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(notificationsQuery()),
  component: NotificationsPage,
});

function NotificationsPage() {
  const queryClient = useQueryClient();
  const { data: me } = useSuspenseQuery(meQuery());
  const { data: notifications } = useSuspenseQuery(notificationsQuery());
  const unread = notifications.filter((n) => !n.is_read).length;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const markRead = async (id: string) => {
    const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    refresh();
  };
  const markAll = async () => {
    if (!me) return;
    const { error } = await supabase.from("notifications").update({ is_read: true }).eq("user_id", me.id).eq("is_read", false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success("All caught up!");
    refresh();
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    refresh();
  };

  return (
    <>
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description={unread ? `${unread} unread` : "You're all caught up."}
        actions={
          unread > 0 && (
            <Button variant="outline" onClick={markAll}><CheckCheck /> Mark all read</Button>
          )
        }
      />
      {notifications.length === 0 ? (
        <EmptyState title="No notifications yet" body="You'll hear from us here when a party is submitted, approved or updated." />
      ) : (
        <ul className="grid gap-3">
          {notifications.map((n) => (
            <li key={n.id} className={`flex items-start gap-4 rounded-2xl border-2 p-4 ${n.is_read ? "border-border bg-card/60" : "border-ink bg-card shadow-pop-sm"}`}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-ink ${n.is_read ? "bg-muted" : "bg-primary text-primary-foreground"}`}>
                <Bell className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{n.title}</p>
                <p className="text-sm text-muted-foreground break-words">{n.body}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-muted-foreground">{formatRelative(n.created_at)}</span>
                  {n.party_id && (
                    <Link
                      to="/parties/$partyId"
                      params={{ partyId: n.party_id }}
                      onClick={() => !n.is_read && markRead(n.id)}
                      className="font-semibold text-primary hover:underline"
                    >
                      View party
                    </Link>
                  )}
                  {!n.is_read && (
                    <button className="font-semibold hover:underline" onClick={() => markRead(n.id)}>Mark read</button>
                  )}
                </div>
              </div>
              <Button variant="ghost" size="icon" aria-label="Delete notification" onClick={() => remove(n.id)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
