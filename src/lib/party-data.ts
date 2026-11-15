import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type PartyRow = Tables<"parties">;
export type Party = PartyRow & { owner: { full_name: string; email: string | null } | null };
export type StatusHistory = Tables<"party_status_history">;
export type Notification = Tables<"notifications">;
export type Profile = Tables<"profiles">;

export interface Me {
  id: string;
  email: string | null;
  fullName: string;
  isAdmin: boolean;
}

export const meQuery = () =>
  queryOptions({
    queryKey: ["me"],
    queryFn: async (): Promise<Me | null> => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) return null;
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      return {
        id: user.id,
        email: user.email ?? null,
        fullName: profile?.full_name || user.email?.split("@")[0] || "Friend",
        isAdmin: (roles ?? []).some((r) => r.role === "admin"),
      };
    },
    staleTime: 60_000,
  });

const PARTY_SELECT = "*, owner:profiles(full_name, email)";

export const partiesQuery = () =>
  queryOptions({
    queryKey: ["parties"],
    queryFn: async (): Promise<Party[]> => {
      const { data, error } = await supabase
        .from("parties")
        .select(PARTY_SELECT)
        .order("event_date", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Party[];
    },
  });

export const partyQuery = (id: string) =>
  queryOptions({
    queryKey: ["parties", id],
    queryFn: async (): Promise<Party | null> => {
      const { data, error } = await supabase
        .from("parties")
        .select(PARTY_SELECT)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return (data as Party | null) ?? null;
    },
  });

export const partyHistoryQuery = (id: string) =>
  queryOptions({
    queryKey: ["parties", id, "history"],
    queryFn: async (): Promise<StatusHistory[]> => {
      const { data, error } = await supabase
        .from("party_status_history")
        .select("*")
        .eq("party_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

export const notificationsQuery = () =>
  queryOptions({
    queryKey: ["notifications"],
    queryFn: async (): Promise<Notification[]> => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

export interface MemberRow extends Profile {
  isAdmin: boolean;
}

export const membersQuery = () =>
  queryOptions({
    queryKey: ["members"],
    queryFn: async (): Promise<MemberRow[]> => {
      const [{ data: profiles, error }, { data: roles, error: rolesError }] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: true }),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      if (error) throw error;
      if (rolesError) throw rolesError;
      const admins = new Set((roles ?? []).filter((r) => r.role === "admin").map((r) => r.user_id));
      return (profiles ?? []).map((p) => ({ ...p, isAdmin: admins.has(p.id) }));
    },
  });

export function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return "Something went wrong. Please try again.";
}
