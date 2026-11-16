import { Badge } from "@/components/ui/badge";
import type { ProcessingStatus } from "@/types";

const CONFIG: Record<ProcessingStatus, { label: string; variant: "success" | "warning" | "destructive" | "secondary" }> = {
  processed: { label: "Processed", variant: "success" },
  processing: { label: "Processing", variant: "warning" },
  uploaded: { label: "Uploaded", variant: "secondary" },
  failed: { label: "Failed", variant: "destructive" },
};

/** Colored status pill for the document state machine. */
export function StatusBadge({ status, title }: { status: ProcessingStatus; title?: string }) {
  const cfg = CONFIG[status] ?? { label: status, variant: "secondary" as const };
  return (
    <Badge variant={cfg.variant} title={title}>
      {cfg.label}
    </Badge>
  );
}
