import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BarChart3,
  LayoutDashboard,
  LogOut,
  Menu,
  PartyPopper,
  Plus,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "./logo";
import { meQuery, notificationsQuery } from "@/lib/party-data";

type NavItem = {
  to: "/dashboard" | "/parties" | "/notifications" | "/reports" | "/users";
  label: string;
  icon: typeof Bell;
  adminOnly?: boolean;
};

const NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/parties", label: "Parties", icon: PartyPopper },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/reports", label: "Reports", icon: BarChart3, adminOnly: true },
  { to: "/users", label: "People", icon: Users, adminOnly: true },
];

function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

function NavLinks({ isAdmin, unread, onNavigate }: { isAdmin: boolean; unread: number; onNavigate?: (() => void) | undefined }) {
  return (
    <nav className="grid gap-1">
      {NAV.filter((n) => !n.adminOnly || isAdmin).map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
        >
          <item.icon className="h-4 w-4" />
          <span className="flex-1">{item.label}</span>
          {item.to === "/notifications" && unread > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-sidebar-primary px-1.5 text-[11px] font-bold text-sidebar-primary-foreground">
              {unread}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const { data: me } = useQuery(meQuery());
  const { data: notifications = [] } = useQuery(notificationsQuery());
  const unread = notifications.filter((n) => !n.is_read).length;
  const signOut = useSignOut();

  return (
    <div className="flex h-full flex-col gap-6 bg-night p-5 text-sidebar-foreground">
      <Logo to="/dashboard" />
      <Button asChild variant="festive" className="w-full" onClick={onNavigate}>
        <Link to="/parties/new">
          <Plus /> Plan a party
        </Link>
      </Button>
      <NavLinks isAdmin={!!me?.isAdmin} unread={unread} onNavigate={onNavigate} />
      <div className="mt-auto rounded-2xl border border-sidebar-border bg-sidebar-accent/60 p-4">
        <div className="flex items-center gap-2">
          <p className="truncate font-semibold">{me?.fullName}</p>
          {me?.isAdmin && <Badge variant="admin">Admin</Badge>}
        </div>
        <p className="truncate text-xs text-sidebar-foreground/70">{me?.email}</p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3 -ml-2 text-sidebar-foreground hover:bg-sidebar-border hover:text-sidebar-foreground"
          onClick={signOut}
        >
          <LogOut /> Sign out
        </Button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block">
        <SidebarBody />
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b-2 border-ink bg-background/95 px-4 py-3 backdrop-blur lg:hidden">
        <Logo to="/dashboard" className="text-lg" />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Open menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 border-r-2 border-ink p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SidebarBody onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-12">{children}</main>
    </div>
  );
}
