import { Bot } from "lucide-react";

import { useI18n } from "@/contexts/I18nContext";

/** Animated "thinking…" indicator shown while the model answers. */
export function TypingIndicator() {
  const { t, lang } = useI18n();

  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest-700 text-white">
        <Bot className="h-4 w-4" />
      </div>
      <div className="rounded-2xl rounded-bl-md border border-mist-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="flex gap-1">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-forest-600 [animation-delay:0ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-forest-600 [animation-delay:150ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-forest-600 [animation-delay:300ms]" />
          </span>
          <span className={`text-xs text-charcoal-700/70 ${lang === "bn" ? "font-bangla" : ""}`}>
            {t("thinking")}
          </span>
        </div>
      </div>
    </div>
  );
}
