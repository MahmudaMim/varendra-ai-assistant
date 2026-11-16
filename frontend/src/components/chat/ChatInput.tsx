import { SendHorizonal } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/I18nContext";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

const MAX_LENGTH = 2000;

/** Chat composer: Enter sends, Shift+Enter inserts a newline. */
export function ChatInput({ onSend, disabled = false, autoFocus = false }: ChatInputProps) {
  const { t, lang } = useI18n();
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

  const submit = () => {
    const message = value.trim();
    if (!message || disabled) return;
    onSend(message);
    setValue("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const grow = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  return (
    <div className="flex items-end gap-2 rounded-2xl border border-mist-300 bg-white p-2 shadow-sm transition-colors focus-within:border-forest-600 focus-within:ring-2 focus-within:ring-forest-600/20">
      <textarea
        ref={textareaRef}
        value={value}
        rows={1}
        maxLength={MAX_LENGTH}
        placeholder={t("placeholder")}
        onChange={(e) => {
          setValue(e.target.value);
          grow(e.currentTarget);
        }}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        aria-label="Message"
        className={`max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-charcoal-900 placeholder:text-charcoal-700/50 focus:outline-none disabled:opacity-60 ${
          lang === "bn" ? "font-bangla" : ""
        }`}
      />
      <Button
        onClick={submit}
        disabled={disabled || !value.trim()}
        size="icon"
        aria-label={t("send")}
        className="h-10 w-10 shrink-0"
      >
        <SendHorizonal className="h-4 w-4" />
      </Button>
    </div>
  );
}
