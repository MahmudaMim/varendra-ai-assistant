import { Sparkles } from "lucide-react";

import { useI18n } from "@/contexts/I18nContext";

const QUESTIONS = {
  en: [
    "What are the admission requirements for undergraduate programs?",
    "Which departments offer Computer Science & Engineering?",
    "How much is the tuition fee for BBA?",
    "Where is Varendra University located?",
    "Does the university offer any scholarships?",
  ],
  bn: [
    "স্নাতক প্রোগ্রামে ভর্তির যোগ্যতা কী?",
    "কোন বিভাগে কম্পিউটার সায়েন্স অ্যান্ড ইঞ্জিনিয়ারিং পড়ানো হয়?",
    "বিবিএ টিউশন ফি কত?",
    "বরেন্দ্র বিশ্ববিদ্যালয় কোথায় অবস্থিত?",
    "বিশ্ববিদ্যালয় কি কোনো বৃত্তি দেয়?",
  ],
} as const;

/** Clickable example questions shown on the landing state. */
export function SuggestedQuestions({ onPick }: { onPick: (q: string) => void }) {
  const { t, lang } = useI18n();
  const questions = QUESTIONS[lang];

  return (
    <div className="w-full">
      <p className="mb-3 flex items-center justify-center gap-1.5 text-xs font-medium uppercase tracking-wide text-charcoal-700/60">
        <Sparkles className="h-3.5 w-3.5 text-gold-500" />
        {t("suggested")}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {questions.map((question) => (
          <button
            key={question}
            onClick={() => onPick(question)}
            className={`rounded-xl border border-mist-200 bg-white px-4 py-3 text-left text-sm text-charcoal-800 shadow-sm transition-all hover:-translate-y-0.5 hover:border-forest-600/50 hover:shadow-md ${
              lang === "bn" ? "font-bangla" : ""
            }`}
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}
