import type { InputHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Input({ className, type = "text", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-lg border border-mist-300 bg-white px-3 py-2 text-sm text-charcoal-900 shadow-sm transition-colors placeholder:text-charcoal-700/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:border-forest-600 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
