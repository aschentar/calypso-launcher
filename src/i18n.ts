import ru from "./locales/ru.json";
import en from "./locales/en.json";

export type LangChoice = "auto" | "ru" | "en";
export type Lang = "ru" | "en";

const dictionaries: Record<Lang, Record<string, string>> = { ru, en };

export function resolveLang(choice: LangChoice): Lang {
  if (choice === "auto") {
    return navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
  }
  return choice;
}

export function makeT(lang: Lang) {
  return (key: string, vars?: Record<string, string | number>): string => {
    let text = dictionaries[lang][key] ?? dictionaries.en[key] ?? key;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        text = text.replace(`{${name}}`, String(value));
      }
    }
    return text;
  };
}

export type T = ReturnType<typeof makeT>;

// Ошибки из Rust приходят как "err.ключ" или "err.ключ|деталь".
// Если ключа нет в словаре, показываем исходный текст.
export function translateError(raw: string, t: T): string {
  if (!raw.startsWith("err.")) return raw;
  const sep = raw.indexOf("|");
  const key = sep === -1 ? raw : raw.slice(0, sep);
  const detail = sep === -1 ? "" : raw.slice(sep + 1);
  const text = t(key, { detail });
  return text === key ? raw : text;
}
