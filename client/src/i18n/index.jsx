import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Lightweight i18n.
 *  - Translation files live in src/i18n/locales/<lang>/<area>.json and are merged automatically (no registration needed).
 *  - Keys are flat dot-notation strings, e.g. "nav.home". Missing keys fall back to English, then to the key itself.
 *  - Interpolation: t('greeting', { name: 'Ada' }) with "Hello, {name}" in the JSON.
 *  - To add a language (e.g. French): create locales/fr/*.json, and add it to LANGUAGES below. Nothing else changes.
 *  - Official exam questions / learning materials are NEVER machine-translated; they keep their own `language` label.
 */
export const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'rw', label: 'Kinyarwanda', short: 'RW' },
  // { code: 'fr', label: 'Français', short: 'FR' },  // ← enable once locales/fr/*.json exist
];

const modules = import.meta.glob('./locales/*/*.json', { eager: true });
const dictionaries = {};
for (const [path, mod] of Object.entries(modules)) {
  const lang = path.split('/')[2];
  dictionaries[lang] = { ...(dictionaries[lang] || {}), ...(mod.default || mod) };
}

const STORAGE_KEY = 'somasmart_lang';
const supported = () => LANGUAGES.map((l) => l.code);

function initialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && supported().includes(saved)) return saved;
  } catch { /* storage unavailable */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language || 'en').slice(0, 2).toLowerCase();
  return supported().includes(nav) ? nav : 'en';
}

export function translate(lang, key, vars) {
  let str = dictionaries[lang]?.[key] ?? dictionaries.en?.[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) str = str.replaceAll(`{${k}}`, String(v));
  return str;
}

const I18nContext = createContext({ lang: 'en', setLang: () => {}, t: (k) => k });

export function I18nProvider({ children, defaultLang }) {
  const [lang, setLangState] = useState(defaultLang || initialLanguage);
  const setLang = useCallback((code) => {
    if (!supported().includes(code)) return;
    setLangState(code);
    try { localStorage.setItem(STORAGE_KEY, code); } catch { /* ignore */ }
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** const { t, lang, setLang } = useI18n(); */
export const useI18n = () => useContext(I18nContext);
export const useT = () => useContext(I18nContext).t;
