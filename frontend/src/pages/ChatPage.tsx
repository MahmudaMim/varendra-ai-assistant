import { Languages, MessageSquarePlus, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ChatInput } from "@/components/chat/ChatInput";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { SuggestedQuestions } from "@/components/chat/SuggestedQuestions";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/I18nContext";
import { chatApi, getErrorMessage } from "@/services/api";
import type { ChatMessageItem } from "@/types";

interface ChatPageProps {
  /** Rendered inside the admin Chat Preview page. */
  embedded?: boolean;
}

export function ChatPage({ embedded = false }: ChatPageProps) {
  const { t, lang, setLang } = useI18n();
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const send = async (text: string) => {
    if (loading) return;
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setLoading(true);

    try {
      const res = await chatApi.ask({ message: text, session_id: sessionId, history });
      setSessionId(res.session_id);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, citations: res.citations },
      ]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setMessages([]);
    setSessionId(undefined);
  };

  const showHero = messages.length === 0 && !embedded;

  return (
    <div className={`flex flex-col ${embedded ? "h-full" : "min-h-screen bg-mist-100"}`}>
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-mist-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            <Logo className="h-9 w-9" />
            <div className="leading-tight">
              <p className="text-sm font-bold text-forest-800">Varendra University</p>
              <p className="text-[11px] text-charcoal-700/70">AI Knowledge Assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLang(lang === "en" ? "bn" : "en")}
              title="Switch language"
            >
              <Languages className="h-4 w-4" />
              {t("language")}
            </Button>
            {messages.length > 0 && (
              <Button variant="ghost" size="sm" onClick={reset}>
                <MessageSquarePlus className="h-4 w-4" />
                <span className="hidden sm:inline">{t("newChat")}</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4">
        {showHero ? (
          <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-gold-500/50 bg-gold-500/10 px-3 py-1 text-xs font-medium text-gold-600">
              <Sparkles className="h-3.5 w-3.5" />
              {t("tagline")}
            </span>
            <h1
              className={`max-w-2xl text-3xl font-bold leading-tight text-charcoal-900 sm:text-4xl ${
                lang === "bn" ? "font-bangla" : ""
              }`}
            >
              {t("heroTitle")}
            </h1>
            <p
              className={`mt-4 max-w-2xl text-sm leading-relaxed text-charcoal-700/80 sm:text-base ${
                lang === "bn" ? "font-bangla" : ""
              }`}
            >
              {t("heroDescription")}
            </p>

            <div className="mt-8 w-full">
              <ChatInput onSend={send} disabled={loading} autoFocus />
            </div>

            <div className="mt-8 w-full">
              <SuggestedQuestions onPick={send} />
            </div>

            <p
              className={`mt-10 max-w-xl text-xs text-charcoal-700/60 ${
                lang === "bn" ? "font-bangla" : ""
              }`}
            >
              {t("disclaimer")}
            </p>
          </div>
        ) : (
          <div className="flex-1 space-y-5 py-6">
            {messages.length === 0 && (
              <p className="py-8 text-center text-sm text-charcoal-700/70">{t("welcome")}</p>
            )}
            {messages.map((message, i) => (
              <MessageBubble key={i} message={message} />
            ))}
            {loading && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer (conversation view) */}
      {!showHero && (
        <div className="sticky bottom-0 border-t border-mist-200 bg-white/90 backdrop-blur">
          <div className="mx-auto w-full max-w-5xl px-4 py-3">
            <ChatInput onSend={send} disabled={loading} />
            <p
              className={`mt-2 text-center text-[11px] text-charcoal-700/60 ${
                lang === "bn" ? "font-bangla" : ""
              }`}
            >
              {t("disclaimer")}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
