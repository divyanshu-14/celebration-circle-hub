import { format, formatDistanceToNow } from "date-fns";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export const formatMoney = (value: number) => money.format(value);
export const formatDate = (iso: string) => format(new Date(iso), "EEE, d MMM yyyy");
export const formatDateTime = (iso: string) => format(new Date(iso), "EEE, d MMM yyyy · h:mm a");
export const formatRelative = (iso: string) =>
  formatDistanceToNow(new Date(iso), { addSuffix: true });
export const toDateTimeLocal = (iso: string) => format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
