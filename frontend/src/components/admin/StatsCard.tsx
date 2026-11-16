import type { LucideIcon } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

interface StatsCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  accent?: "green" | "gold" | "red" | "gray" | "blue";
  loading?: boolean;
}

const ACCENTS = {
  green: "bg-forest-700/10 text-forest-700",
  gold: "bg-gold-500/15 text-gold-600",
  red: "bg-red-100 text-red-600",
  gray: "bg-mist-200 text-charcoal-700",
  blue: "bg-sky-100 text-sky-700",
} as const;

/** Dashboard statistic card with loading skeleton. */
export function StatsCard({ label, value, icon: Icon, accent = "green", loading }: StatsCardProps) {
  return (
    <div className="rounded-2xl border border-mist-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-charcoal-700/80">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${ACCENTS[accent]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-20" />
      ) : (
        <p className="mt-2 text-3xl font-bold text-charcoal-900">{value}</p>
      )}
    </div>
  );
}
