import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, CheckCircle2, ClipboardList } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/logo";
import { StatusBadge } from "@/components/app/status-badge";
import heroImg from "@/assets/party-hero.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Confetti HQ — Plan, approve and track every party" },
      {
        name: "description",
        content: "One home for party requests, approvals, status tracking, notifications and reports.",
      },
      { property: "og:title", content: "Confetti HQ — Plan, approve and track every party" },
      {
        property: "og:description",
        content: "One home for party requests, approvals, status tracking, notifications and reports.",
      },
    ],
  }),
  component: Index,
});

const STEPS = [
  { icon: ClipboardList, title: "Request", body: "Hosts describe the date, venue, guests and budget in one simple form." },
  { icon: CheckCircle2, title: "Review", body: "Admins approve or decline with a note — hosts are notified instantly." },
  { icon: BarChart3, title: "Report", body: "See what's coming up, approval rates and budgets at a glance." },
];

function Index() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  return (
    <div className="min-h-screen overflow-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <Button asChild variant="outline">
          {signedIn ? <Link to="/dashboard">Dashboard</Link> : <Link to="/auth">Sign in</Link>}
        </Button>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-8 lg:grid-cols-[1.05fr_1fr] lg:pt-14">
        <div className="animate-rise">
          <p className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-accent px-3 py-1 text-xs font-bold uppercase tracking-widest">
            Party planning, organised
          </p>
          <h1 className="mt-6 text-5xl font-extrabold leading-[0.95] sm:text-6xl lg:text-7xl">
            Every party, <span className="text-festive">from idea to confetti.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground">
            Collect party requests, approve them in one click, and keep every host in the loop until the last balloon pops.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="festive" size="lg">
              <Link to={signedIn ? "/dashboard" : "/auth"}>
                {signedIn ? "Open dashboard" : "Get started"} <ArrowRight />
              </Link>
            </Button>
            {!signedIn && (
              <Button asChild variant="outline" size="lg">
                <Link to="/auth">I have an account</Link>
              </Button>
            )}
          </div>
        </div>

        <div className="relative">
          <div className="overflow-hidden rounded-[2rem] border-2 border-ink shadow-pop-lg">
            <img src={heroImg} alt="Party table with balloons, a cake with sparklers and cocktails" width={1600} height={1104} className="aspect-[4/3] w-full object-cover" />
          </div>
          <div className="absolute -bottom-6 -left-4 w-64 card-pop p-4 animate-float sm:-left-10">
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Sat, 6 Dec</p>
            <p className="mt-1 font-display text-lg font-extrabold">Disco Rooftop Night</p>
            <div className="mt-2 flex gap-2">
              <StatusBadge status="approved" />
            </div>
          </div>
          <div className="absolute -right-3 -top-5 hidden card-pop px-4 py-3 sm:block">
            <StatusBadge status="pending" />
          </div>
        </div>
      </section>

      <section className="border-y-2 border-ink bg-night text-sidebar-foreground">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-16 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title} className="rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl border-2 border-ink bg-accent text-accent-foreground">
                  <s.icon className="h-5 w-5" />
                </span>
                <span className="font-display text-sm font-bold text-sidebar-foreground/60">0{i + 1}</span>
              </div>
              <h2 className="mt-4 text-2xl font-extrabold">{s.title}</h2>
              <p className="mt-2 text-sidebar-foreground/75">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted-foreground">
        © {new Date().getFullYear()} Confetti HQ
      </footer>
    </div>
  );
}
