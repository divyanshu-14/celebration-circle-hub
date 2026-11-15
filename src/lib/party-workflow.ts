export type PartyStatus = "draft" | "pending" | "approved" | "rejected" | "completed" | "cancelled";

export const PARTY_STATUSES: PartyStatus[] = [
  "draft",
  "pending",
  "approved",
  "rejected",
  "completed",
  "cancelled",
];

export const STATUS_LABELS: Record<PartyStatus, string> = {
  draft: "Draft",
  pending: "Awaiting review",
  approved: "Approved",
  rejected: "Not approved",
  completed: "Completed",
  cancelled: "Cancelled",
};

export type PartyAction = "submit" | "approve" | "reject" | "complete" | "cancel";

export const ACTION_TARGET: Record<PartyAction, PartyStatus> = {
  submit: "pending",
  approve: "approved",
  reject: "rejected",
  complete: "completed",
  cancel: "cancelled",
};

export const ACTION_LABELS: Record<PartyAction, string> = {
  submit: "Submit for review",
  approve: "Approve",
  reject: "Decline",
  complete: "Mark completed",
  cancel: "Cancel party",
};

// Mirrors public.party_transition_allowed in the database (the database is the source of truth).
const MEMBER_TRANSITIONS: Array<[PartyStatus, PartyStatus]> = [
  ["draft", "pending"],
  ["rejected", "pending"],
  ["draft", "cancelled"],
  ["pending", "cancelled"],
  ["approved", "cancelled"],
];

const ADMIN_TRANSITIONS: Array<[PartyStatus, PartyStatus]> = [
  ...MEMBER_TRANSITIONS,
  ["pending", "approved"],
  ["pending", "rejected"],
  ["approved", "completed"],
];

export function canTransition(from: PartyStatus, to: PartyStatus, isAdmin: boolean): boolean {
  const list = isAdmin ? ADMIN_TRANSITIONS : MEMBER_TRANSITIONS;
  return list.some(([f, t]) => f === from && t === to);
}

export interface Actor {
  isAdmin: boolean;
  isOwner: boolean;
}

export function availableActions(status: PartyStatus, actor: Actor): PartyAction[] {
  if (!actor.isAdmin && !actor.isOwner) return [];
  return (Object.keys(ACTION_TARGET) as PartyAction[]).filter((action) => {
    if (action === "submit" && !actor.isOwner) return false;
    return canTransition(status, ACTION_TARGET[action], actor.isAdmin);
  });
}

export function canEditDetails(status: PartyStatus, actor: Actor): boolean {
  if (actor.isAdmin) return status !== "completed" && status !== "cancelled";
  if (!actor.isOwner) return false;
  return status === "draft" || status === "pending" || status === "rejected";
}

export function canDelete(status: PartyStatus, actor: Actor): boolean {
  if (actor.isAdmin) return true;
  if (!actor.isOwner) return false;
  return status === "draft" || status === "rejected" || status === "cancelled";
}
