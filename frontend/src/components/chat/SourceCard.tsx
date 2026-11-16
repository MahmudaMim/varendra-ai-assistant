import { BookOpen, FileText } from "lucide-react";

import type { Citation } from "@/types";

/** One source card rendered under an AI answer. */
export function SourceCard({ citation, index }: { citation: Citation; index: number }) {
  return (
    <div className="rounded-xl border border-mist-200 bg-mist-50 p-3 transition-colors hover:border-forest-600/40">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-forest-700 px-1 text-[11px] font-bold text-white">
          {index}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-charcoal-900" title={citation.document_title}>
            {citation.document_title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-charcoal-700/70">
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3 w-3" />
              {citation.filename}
            </span>
            {citation.page_number != null && <span>Page {citation.page_number}</span>}
            {citation.section_heading && (
              <span className="inline-flex items-center gap-1 truncate">
                <BookOpen className="h-3 w-3" />
                {citation.section_heading}
              </span>
            )}
          </div>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-charcoal-700/80">
            {citation.excerpt}
          </p>
        </div>
      </div>
    </div>
  );
}
