import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Language = "en" | "bn";

const STRINGS = {
  en: {
    tagline: "Official knowledge assistant of Varendra University, Rajshahi",
    heroTitle: "Ask Anything About Varendra University",
    heroDescription:
      "Get instant, accurate answers about admissions, faculties, departments, fees, dormitories and campus life — grounded in official university documents.",
    placeholder: "Ask about admissions, fees, departments…",
    send: "Send",
    newChat: "New chat",
    suggested: "Suggested questions",
    thinking: "Thinking…",
    sources: "Sources",
    noAnswer:
      "I could not find that information in the university knowledge base. Please try rephrasing your question, or contact the university directly.",
    disclaimer:
      "Answers are generated from uploaded university documents and may not reflect the very latest changes.",
    loadingChat: "Loading…",
    errorGeneric: "Something went wrong. Please try again.",
    welcome: "Hello! Ask me anything about Varendra University.",
    adminLogin: "Admin login",
    clearChat: "Clear conversation",
    language: "বাংলা",
  },
  bn: {
    tagline: "রাজশাহী বরেন্দ্র বিশ্ববিদ্যালয়ের অফিসিয়াল নলেজ অ্যাসিস্ট্যান্ট",
    heroTitle: "বরেন্দ্র বিশ্ববিদ্যালয় সম্পর্কে যেকোনো প্রশ্ন করুন",
    heroDescription:
      "ভর্তি, অনুষদ, বিভাগ, ফি, ছাত্রাবাস ও ক্যাম্পাস জীবন সম্পর্কে সরাসরি অফিসিয়াল ডকুমেন্ট থেকে নির্ভুল উত্তর পান।",
    placeholder: "ভর্তি, ফি, বিভাগ নিয়ে জিজ্ঞাসা করুন…",
    send: "পাঠান",
    newChat: "নতুন চ্যাট",
    suggested: "প্রস্তাবিত প্রশ্ন",
    thinking: "ভাবছি…",
    sources: "উৎস",
    noAnswer:
      "বিশ্ববিদ্যালয়ের নলেজ বেসে এই তথ্যটি খুঁজে পাওয়া যায়নি। প্রশ্নটি একটু কাটছাড়া করে চেষ্টা করুন অথবা বিশ্ববিদ্যালয়ে যোগাযোগ করুন।",
    disclaimer:
      "উত্তরগুলো আপলোড করা ডকুমেন্ট থেকে তৈরি; সর্বশেষ পরিবর্তন থাকতে পারে।",
    loadingChat: "লোড হচ্ছে…",
    errorGeneric: "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।",
    welcome: "হ্যালো! বরেন্দ্র বিশ্ববিদ্যালয় সম্পর্কে যেকোনো প্রশ্ন করুন।",
    adminLogin: "অ্যাডমিন লগইন",
    clearChat: "কথোপকথন মুছুন",
    language: "English",
  },
} as const;

export type StringKey = keyof (typeof STRINGS)["en"];

interface I18nState {
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: StringKey) => string;
}

const I18nContext = createContext<I18nState | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem("vu_lang");
    return saved === "bn" ? "bn" : "en";
  });

  useEffect(() => {
    localStorage.setItem("vu_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (key: StringKey): string => STRINGS[lang][key];

  return (
    <I18nContext.Provider value={{ lang, setLang: setLangState, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nState {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within <I18nProvider>");
  return ctx;
}
