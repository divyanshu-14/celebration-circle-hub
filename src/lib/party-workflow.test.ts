import { describe, expect, it } from "vitest";
import { availableActions, canDelete, canEditDetails, canTransition } from "./party-workflow";

const host = { isAdmin: false, isOwner: true };
const admin = { isAdmin: true, isOwner: false };
const stranger = { isAdmin: false, isOwner: false };

describe("party workflow", () => {
  it("lets a host submit a draft for review", () => {
    expect(canTransition("draft", "pending", false)).toBe(true);
  });

  it("does not let a host approve their own party", () => {
    expect(canTransition("pending", "approved", false)).toBe(false);
    expect(availableActions("pending", host)).not.toContain("approve");
  });

  it("lets an admin approve or decline a pending party", () => {
    expect(availableActions("pending", admin)).toEqual(
      expect.arrayContaining(["approve", "reject", "cancel"]),
    );
  });

  it("only allows completing an approved party", () => {
    expect(canTransition("pending", "completed", true)).toBe(false);
    expect(canTransition("approved", "completed", true)).toBe(true);
  });

  it("lets a host resubmit a declined party", () => {
    expect(canTransition("rejected", "pending", false)).toBe(true);
  });

  it("locks details for the host once a party is approved", () => {
    expect(canEditDetails("rejected", host)).toBe(true);
    expect(canEditDetails("approved", host)).toBe(false);
  });

  it("lets a host delete drafts but not approved parties", () => {
    expect(canDelete("draft", host)).toBe(true);
    expect(canDelete("approved", host)).toBe(false);
  });

  it("gives other members no actions on someone else's party", () => {
    expect(availableActions("pending", stranger)).toEqual([]);
  });
});
