import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { LANGS, type Lang, type TopicTest } from '../types';
import { en, type Messages } from './en';
import { ru } from './ru';

const MESSAGES: Record<Lang, Messages> = { en, ru };
const LANG_KEY = 'learner.lang';

const isLang = (x: unknown): x is Lang => LANGS.includes(x as Lang);

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (isLang(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  return navigator.language.startsWith('ru') ? 'ru' : 'en';
}

interface LangValue {
  lang: Lang;
  t: Messages;
  setLang: (lang: Lang) => void;
}

const LangContext = createContext<LangValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang]);

  return <LangContext.Provider value={{ lang, t: MESSAGES[lang], setLang }}>{children}</LangContext.Provider>;
}

export function useLang(): LangValue {
  const value = useContext(LangContext);
  if (!value) throw new Error('LangProvider is missing');
  return value;
}

/** Translates a source string of a test; untranslated strings are shown as they are. */
export const trText = (tr: TopicTest['tr'], lang: Lang, text: string) => tr?.[lang]?.[text] ?? text;

/** Label of a type from the program; unknown types are shown as they are. */
export const typeLabel = (t: Messages, type: string) => (t.types as Record<string, string>)[type] ?? type;
