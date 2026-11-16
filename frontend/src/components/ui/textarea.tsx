import type { TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "flex min-h-[80px] w-full rounded-lg border border-mist-300 bg-white px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-charcoal-700/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:border-forest-600 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
