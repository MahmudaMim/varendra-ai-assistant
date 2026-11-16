import { Bot, User } from "lucide-react";
import ReactMarkdown from "react-markdown";

import { SourceCard } from "@/components/chat/SourceCard";
import { useI18n } from "@/contexts/I18nContext";
import type { ChatMessageItem } from "@/types";

/** User / assistant message bubble with markdown + source cards. */
export function MessageBubble({ message }: { message: ChatMessageItem }) {
  const { t, lang } = useI18n();
  const isUser = message.role === "user";

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          isUser ? "bg-gold-500 text-charcoal-900" : "bg-forest-700 text-white"
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      <div className={`max-w-[min(46rem,85%)] ${isUser ? "text-right" : ""}`}>
        <div
          className={`inline-block rounded-2xl px-4 py-3 text-left shadow-sm ${
            isUser
              ? "rounded-br-md bg-forest-700 text-white"
              : "rounded-bl-md border border-mist-200 bg-white text-charcoal-900"
          } ${lang === "bn" ? "font-bangla" : ""}`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
          ) : (
            <div className="prose-vu text-sm leading-relaxed">
              <ReactMarkdown
                components={{
                  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                  ul: ({ children }) => <ul className="mb-2 ml-5 list-disc last:mb-0">{children}</ul>,
                  ol: ({ children }) => <ol className="mb-2 ml-5 list-decimal last:mb-0">{children}</ol>,
                  li: ({ children }) => <li className="mb-0.5">{children}</li>,
                  h1: ({ children }) => <h3 className="mb-2 text-base font-semibold">{children}</h3>,
                  h2: ({ children }) => <h3 className="mb-2 text-base font-semibold">{children}</h3>,
                  h3: ({ children }) => <h4 className="mb-1.5 font-semibold">{children}</h4>,
                  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                  code: ({ children }) => (
                    <code className="rounded bg-mist-100 px-1 py-0.5 text-xs">{children}</code>
                  ),
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {message.citations && message.citations.length > 0 && (
          <div className="mt-2 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-charcoal-700/60">
              {t("sources")}
            </p>
            {message.citations.map((citation, i) => (
              <SourceCard key={`${citation.document_id}-${i}`} citation={citation} index={i + 1} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
