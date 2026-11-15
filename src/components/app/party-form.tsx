import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { partyFormSchema, type PartyFormOutput, type PartyFormValues } from "@/lib/party-schema";
import type { ReactNode } from "react";

export interface PartyFormProps {
  defaultValues?: Partial<PartyFormValues>;
  requireFutureDate: boolean;
  /** Render submit buttons; each receives a handler that validates then calls onSubmit with the intent. */
  renderActions: (submit: (intent: string) => () => void, submitting: boolean) => ReactNode;
  onSubmit: (values: PartyFormOutput, intent: string) => Promise<void>;
}

function FieldError({ message }: { message?: string | undefined }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-semibold text-destructive">{message}</p>;
}

export function PartyForm({ defaultValues, requireFutureDate, renderActions, onSubmit }: PartyFormProps) {
  const form = useForm<PartyFormValues, unknown, PartyFormOutput>({
    resolver: zodResolver(partyFormSchema({ requireFutureDate })),
    defaultValues: {
      title: "",
      theme: "",
      venue: "",
      event_date: "",
      guest_count: 20,
      budget: 0,
      description: "",
      ...defaultValues,
    },
  });
  const { register, formState } = form;
  const errors = formState.errors;

  const submit = (intent: string) => form.handleSubmit((values) => onSubmit(values, intent));

  return (
    <form className="grid gap-5" onSubmit={(e) => e.preventDefault()} noValidate>
      <div>
        <Label htmlFor="title">Party name</Label>
        <Input id="title" className="mt-1.5" placeholder="Maya's 30th rooftop bash" {...register("title")} />
        <FieldError message={errors.title?.message} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="theme">Theme</Label>
          <Input id="theme" className="mt-1.5" placeholder="Disco, garden, retro…" {...register("theme")} />
          <FieldError message={errors.theme?.message} />
        </div>
        <div>
          <Label htmlFor="event_date">Date & time</Label>
          <Input id="event_date" type="datetime-local" className="mt-1.5" {...register("event_date")} />
          <FieldError message={errors.event_date?.message} />
        </div>
      </div>
      <div>
        <Label htmlFor="venue">Venue</Label>
        <Input id="venue" className="mt-1.5" placeholder="The Loft, 12 Park Street" {...register("venue")} />
        <FieldError message={errors.venue?.message} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="guest_count">Expected guests</Label>
          <Input id="guest_count" type="number" min={1} max={5000} className="mt-1.5" {...register("guest_count")} />
          <FieldError message={errors.guest_count?.message} />
        </div>
        <div>
          <Label htmlFor="budget">Budget (₹)</Label>
          <Input id="budget" type="number" min={0} step="100" className="mt-1.5" {...register("budget")} />
          <FieldError message={errors.budget?.message} />
        </div>
      </div>
      <div>
        <Label htmlFor="description">Details</Label>
        <Textarea
          id="description"
          rows={5}
          className="mt-1.5"
          placeholder="Food, music, decorations, anything the team should know"
          {...register("description")}
        />
        <FieldError message={errors.description?.message} />
      </div>
      <div className="flex flex-wrap justify-end gap-2 pt-2">{renderActions(submit, formState.isSubmitting)}</div>
    </form>
  );
}
