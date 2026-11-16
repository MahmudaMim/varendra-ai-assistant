import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}

/** Friendly empty state for tables and lists. */
export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-mist-300 bg-white px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-mist-100">
        <Icon className="h-6 w-6 text-charcoal-700/60" />
      </span>
      <p className="font-medium text-charcoal-900">{title}</p>
      {description && <p className="max-w-sm text-sm text-charcoal-700/70">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
