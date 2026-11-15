import { useState } from "react";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Flag,
  MapPin,
  Pencil,
  Send,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/app/status-badge";
import { PartyForm } from "@/components/app/party-form";
import { errorMessage, meQuery, partyHistoryQuery, partyQuery } from "@/lib/party-data";
import {
  ACTION_LABELS,
  ACTION_TARGET,
  STATUS_LABELS,
  availableActions,
  canDelete,
  canEditDetails,
  type PartyAction,
} from "@/lib/party-workflow";
import { formatDateTime, formatMoney, formatRelative, toDateTimeLocal } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/parties/$partyId")({
  loader: async ({ context, params }) => {
    const [party] = await Promise.all([
      context.queryClient.ensureQueryData(partyQuery(params.partyId)),
      context.queryClient.ensureQueryData(partyHistoryQuery(params.partyId)),
    ]);
    if (!party) throw notFound();
    return { title: party.title };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.title ? `${loaderData.title} — Confetti HQ` : "Party — Confetti HQ" },
      { name: "description", content: "Party details, status and history." },
      { property: "og:title", content: loaderData?.title ? `${loaderData.title} — Confetti HQ` : "Party — Confetti HQ" },
      { property: "og:description", content: "Party details, status and history." },
      { name: "robots", content: "noindex" },
    ],
  }),
  notFoundComponent: () => (
    <div className="card-pop p-8 text-center">
      <h1 className="text-2xl font-extrabold">Party not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been deleted, or you don't have access to it.</p>
      <Button asChild className="mt-5"><Link to="/parties">Back to parties</Link></Button>
    </div>
  ),
  component: PartyDetailPage,
});

const ACTION_ICON: Record<PartyAction, typeof Send> = {
  submit: Send,
  approve: CheckCircle2,
  reject: XCircle,
  complete: Flag,
  cancel: XCircle,
};
const ACTION_VARIANT: Record<PartyAction, "festive" | "success" | "destructive" | "accent" | "outline"> = {
  submit: "festive",
  approve: "success",
  reject: "destructive",
  complete: "accent",
  cancel: "outline",
};
const ACTION_TOAST: Record<PartyAction, string> = {
  submit: "Sent for review — an admin will take a look.",
  approve: "Party approved. The host has been notified.",
  reject: "Party declined. The host has been notified.",
  complete: "Marked as completed. Hope it was a blast!",
  cancel: "Party cancelled.",
};

function PartyDetailPage() {
  const { partyId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useSuspenseQuery(meQuery());
  const { data: party } = useSuspenseQuery(partyQuery(partyId));
  const { data: history } = useSuspenseQuery(partyHistoryQuery(partyId));
  const [pendingAction, setPendingAction] = useState<PartyAction | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!party) return null;

  const actor = { isAdmin: !!me?.isAdmin, isOwner: party.owner_id === me?.id };
  const actions = availableActions(party.status, actor);
  const editable = canEditDetails(party.status, actor);
  const deletable = canDelete(party.status, actor);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["parties"] }),
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    ]);

  const openAction = (action: PartyAction) => {
    setNote(action === "approve" || action === "reject" ? (party.admin_note ?? "") : "");
    setNoteError(null);
    setPendingAction(action);
  };

  const runAction = async () => {
    if (!pendingAction) return;
    const trimmed = note.trim();
    if (pendingAction === "reject" && trimmed.length < 3) {
      setNoteError("Let the host know why (at least 3 characters).");
      return;
    }
    if (trimmed.length > 1000) {
      setNoteError("Keep the note under 1,000 characters.");
      return;
    }
    setBusy(true);
    const update: { status: (typeof ACTION_TARGET)[PartyAction]; admin_note?: string | null } = {
      status: ACTION_TARGET[pendingAction],
    };
    if (actor.isAdmin && (pendingAction === "approve" || pendingAction === "reject")) {
      update.admin_note = trimmed || null;
    }
    const { error } = await supabase.from("parties").update(update).eq("id", party.id);
    setBusy(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(ACTION_TOAST[pendingAction]);
    setPendingAction(null);
    await refresh();
  };

  const handleDelete = async () => {
    setBusy(true);
    const { error } = await supabase.from("parties").delete().eq("id", party.id);
    setBusy(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success("Party deleted.");
    queryClient.removeQueries({ queryKey: ["parties", party.id] });
    await queryClient.invalidateQueries({ queryKey: ["parties"] });
    navigate({ to: "/parties", replace: true });
  };

  const needsNote = pendingAction === "approve" || pendingAction === "reject";

  return (
    <>
      <Link to="/parties" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to parties
      </Link>

      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="animate-rise">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={party.status} />
            {party.theme && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
                <Sparkles className="h-4 w-4 text-accent" /> {party.theme}
              </span>
            )}
          </div>
          <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">{party.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Hosted by <span className="font-semibold text-foreground">{actor.isOwner ? "you" : party.owner?.full_name}</span>
            {" · "}created {formatRelative(party.created_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editable && (
            <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> Edit</Button>
          )}
          {deletable && (
            <Button variant="ghost" onClick={() => setConfirmDelete(true)} className="text-destructive hover:text-destructive"><Trash2 /> Delete</Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="grid gap-6">
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { icon: CalendarDays, label: "When", value: formatDateTime(party.event_date) },
              { icon: MapPin, label: "Where", value: party.venue },
              { icon: Users, label: "Guests", value: party.guest_count },
              { icon: Wallet, label: "Budget", value: formatMoney(Number(party.budget)) },
            ].map((f) => (
              <div key={f.label} className="card-pop p-4">
                <f.icon className="h-5 w-5 text-primary" />
                <p className="mt-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{f.label}</p>
                <p className="mt-0.5 font-semibold break-words">{f.value}</p>
              </div>
            ))}
          </section>

          {party.admin_note && (
            <section className={`rounded-2xl border-2 border-ink p-5 ${party.status === "rejected" ? "bg-status-rejected text-on-status-light" : "bg-accent text-accent-foreground"}`}>
              <p className="text-xs font-bold uppercase tracking-widest opacity-80">Note from the admin</p>
              <p className="mt-1 whitespace-pre-wrap font-semibold">{party.admin_note}</p>
            </section>
          )}

          <section className="card-pop p-6">
            <h2 className="text-xl font-extrabold">Details</h2>
            <p className="mt-3 whitespace-pre-wrap text-muted-foreground">
              {party.description || "No extra details added."}
            </p>
          </section>
        </div>

        <div className="grid content-start gap-6">
          <section className="card-pop p-5">
            <h2 className="text-xl font-extrabold">Next steps</h2>
            {actions.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {party.status === "pending"
                  ? "Waiting for an admin to review this party."
                  : party.status === "completed" || party.status === "cancelled"
                    ? "This party is closed."
                    : "Nothing to do right now."}
              </p>
            ) : (
              <div className="mt-4 grid gap-2">
                {actions.map((a) => {
                  const Icon = ACTION_ICON[a];
                  return (
                    <Button key={a} variant={ACTION_VARIANT[a]} className="w-full justify-start" onClick={() => openAction(a)}>
                      <Icon /> {a === "submit" && party.status === "rejected" ? "Resubmit for review" : ACTION_LABELS[a]}
                    </Button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card-pop p-5">
            <h2 className="text-xl font-extrabold">Timeline</h2>
            <ol className="mt-4 grid gap-4 border-l-2 border-ink pl-5">
              {history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-ink bg-primary" />
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={h.to_status} />
                    <span className="text-xs text-muted-foreground">{formatRelative(h.created_at)}</span>
                  </div>
                  <p className="mt-1 text-sm">
                    {h.from_status ? `${STATUS_LABELS[h.from_status]} → ${STATUS_LABELS[h.to_status]}` : "Created"}
                    {" by "}
                    <span className="font-semibold">
                      {h.changed_by === me?.id ? "you" : h.changed_by === party.owner_id ? "host" : "admin"}
                    </span>
                  </p>
                  {h.note && <p className="mt-1 rounded-lg bg-muted p-2 text-xs">“{h.note}”</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      <Dialog open={!!pendingAction} onOpenChange={(o) => !o && setPendingAction(null)}>
        <DialogContent className="border-2 border-ink">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">{pendingAction && ACTION_LABELS[pendingAction]}?</DialogTitle>
            <DialogDescription>
              {pendingAction === "approve" && "The host will be notified that their party is approved."}
              {pendingAction === "reject" && "The host will see your note and can edit and resubmit."}
              {pendingAction === "submit" && "An admin will review the details and approve or decline."}
              {pendingAction === "complete" && "This closes the party and counts it in reports as completed."}
              {pendingAction === "cancel" && "This can't be undone. The party will be closed."}
            </DialogDescription>
          </DialogHeader>
          {needsNote && (
            <div>
              <Label htmlFor="note">{pendingAction === "reject" ? "Reason (required)" : "Note for the host (optional)"}</Label>
              <Textarea id="note" rows={3} className="mt-1.5" value={note} onChange={(e) => setNote(e.target.value)} />
              {noteError && <p className="mt-1 text-xs font-semibold text-destructive">{noteError}</p>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingAction(null)}>Back</Button>
            <Button variant={pendingAction ? ACTION_VARIANT[pendingAction] === "outline" ? "destructive" : ACTION_VARIANT[pendingAction] : "default"} disabled={busy} onClick={runAction}>
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="border-2 border-ink">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Delete this party?</DialogTitle>
            <DialogDescription>It will be removed along with its history. This can't be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Keep it</Button>
            <Button variant="destructive" disabled={busy} onClick={handleDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-2 border-ink sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Edit party</DialogTitle>
          </DialogHeader>
          <PartyForm
            requireFutureDate={party.status === "draft" || party.status === "pending" || party.status === "rejected"}
            defaultValues={{
              title: party.title,
              theme: party.theme,
              venue: party.venue,
              event_date: toDateTimeLocal(party.event_date),
              guest_count: party.guest_count,
              budget: Number(party.budget),
              description: party.description,
            }}
            onSubmit={async (values) => {
              const { error } = await supabase
                .from("parties")
                .update({ ...values, event_date: new Date(values.event_date).toISOString() })
                .eq("id", party.id);
              if (error) {
                toast.error(errorMessage(error));
                return;
              }
              toast.success("Changes saved.");
              setEditing(false);
              await refresh();
            }}
            renderActions={(submit, submitting) => (
              <>
                <Button type="button" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
                <Button type="button" disabled={submitting} onClick={submit("save")}>Save changes</Button>
              </>
            )}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
