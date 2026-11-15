import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, type PartyStatus } from "@/lib/party-workflow";

export function StatusBadge({ status }: { status: PartyStatus }) {
  return <Badge variant={status}>{STATUS_LABELS[status]}</Badge>;
}
