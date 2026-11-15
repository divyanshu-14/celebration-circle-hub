import { z } from "zod";

export const partyFormSchema = (opts: { requireFutureDate: boolean }) =>
  z
    .object({
      title: z.string().trim().min(3, "Give your party a name (3+ characters)").max(120, "Keep the name under 120 characters"),
      theme: z.string().trim().max(80, "Keep the theme under 80 characters"),
      venue: z.string().trim().min(2, "Where is it happening?").max(200, "Keep the venue under 200 characters"),
      event_date: z.string().min(1, "Pick a date and time"),
      guest_count: z.coerce
        .number({ invalid_type_error: "Enter a number" })
        .int("Whole guests only")
        .min(1, "At least 1 guest")
        .max(5000, "Up to 5,000 guests"),
      budget: z.coerce
        .number({ invalid_type_error: "Enter a number" })
        .min(0, "Budget can't be negative")
        .max(10_000_000, "That budget is too large"),
      description: z.string().trim().max(2000, "Keep the description under 2,000 characters"),
    })
    .superRefine((val, ctx) => {
      const date = new Date(val.event_date);
      if (Number.isNaN(date.getTime())) {
        ctx.addIssue({ code: "custom", path: ["event_date"], message: "Pick a valid date" });
      } else if (opts.requireFutureDate && date.getTime() <= Date.now()) {
        ctx.addIssue({ code: "custom", path: ["event_date"], message: "The date must be in the future" });
      }
    });

export type PartyFormValues = z.input<ReturnType<typeof partyFormSchema>>;
export type PartyFormOutput = z.output<ReturnType<typeof partyFormSchema>>;
