import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app/page-header";
import { PartyForm } from "@/components/app/party-form";
import { errorMessage } from "@/lib/party-data";

export const Route = createFileRoute("/_authenticated/parties/new")({
  head: () => ({
    meta: [
      { title: "Plan a party — Confetti HQ" },
      { name: "description", content: "Describe your party and send it for review." },
      { property: "og:title", content: "Plan a party — Confetti HQ" },
      { property: "og:description", content: "Describe your party and send it for review." },
    ],
  }),
  component: NewPartyPage,
});

function NewPartyPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return (
    <>
      <Link to="/parties" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to parties
      </Link>
      <PageHeader eyebrow="New request" title="Plan a party" description="Save it as a draft or send it straight to an admin for review." />
      <div className="max-w-3xl card-pop p-6 sm:p-8">
        <PartyForm
          requireFutureDate
          onSubmit={async (values, intent) => {
            const status = intent === "submit" ? "pending" : "draft";
            const { data, error } = await supabase
              .from("parties")
              .insert({ ...values, event_date: new Date(values.event_date).toISOString(), status })
              .select("id")
              .single();
            if (error) {
              toast.error(errorMessage(error));
              return;
            }
            await queryClient.invalidateQueries({ queryKey: ["parties"] });
            toast.success(status === "pending" ? "Request sent! An admin will review it soon." : "Draft saved.");
            navigate({ to: "/parties/$partyId", params: { partyId: data.id } });
          }}
          renderActions={(submit, submitting) => (
            <>
              <Button type="button" variant="outline" disabled={submitting} onClick={submit("draft")}>Save draft</Button>
              <Button type="button" variant="festive" disabled={submitting} onClick={submit("submit")}>Submit for review</Button>
            </>
          )}
        />
      </div>
    </>
  );
}
