/* Localisation runtime — loads locales/<locale>.json and swaps copy in place. */
(() => {
  "use strict";

  const SUPPORTED_LOCALES = [
    "en-US",
    "zh-CN",
    "es-ES",
    "fr-FR",
    "de-DE",
    "pt-BR",
    "ja-JP",
    "ko-KR",
  ];
  const DEFAULT_LOCALE = "en-US";
  const FALLBACK_LOCALE = "en-US";
  const STORAGE_KEY = "hts.locale";
  const LANGUAGE_MAP = {
    en: "en-US",
    zh: "zh-CN",
    es: "es-ES",
    fr: "fr-FR",
    de: "de-DE",
    pt: "pt-BR",
    ja: "ja-JP",
    ko: "ko-KR",
  };
  const runtimeBaseUrl = new URL(
    ".",
    document.currentScript?.src || window.location.href,
  );

  const dictionaries = {};
  let initialized = false;
  let localePreference = readPreference();
  let activeLocale = resolveLocale(localePreference);

  function normalizeLocale(value) {
    if (SUPPORTED_LOCALES.includes(value)) return value;
    const language = String(value || "").trim().toLowerCase().split(/[-_]/)[0];
    return LANGUAGE_MAP[language] || DEFAULT_LOCALE;
  }

  function resolveLocale(preference) {
    if (preference === "system") return normalizeLocale(navigator.language);
    return normalizeLocale(preference || DEFAULT_LOCALE);
  }

  function readPreference() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "system" || SUPPORTED_LOCALES.includes(saved)) return saved;
    } catch (_error) {
      // Storage can be unavailable in privacy-restricted browser contexts.
    }
    return "system";
  }

  function savePreference(preference) {
    try {
      window.localStorage.setItem(STORAGE_KEY, preference);
    } catch (_error) {
      // The current page can still switch language without persistence.
    }
  }

  function valueAtPath(dictionary, key) {
    return key.split(".").reduce((value, segment) => value?.[segment], dictionary);
  }

  function interpolate(value, parameters) {
    return value.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_match, key) => {
      const replacement = valueAtPath(parameters, key);
      return replacement == null ? "" : String(replacement);
    });
  }

  function t(key, parameters = {}) {
    const localized = valueAtPath(dictionaries[activeLocale], key);
    const fallback = valueAtPath(dictionaries[FALLBACK_LOCALE], key);
    const value = typeof localized === "string" ? localized : fallback;
    return typeof value === "string" ? interpolate(value, parameters) : key;
  }

  function translate(root = document) {
    const bindings = [
      ["data-i18n", "textContent"],
      ["data-i18n-placeholder", "placeholder"],
      ["data-i18n-aria-label", "aria-label"],
      ["data-i18n-title", "title"],
    ];

    for (const [attribute, target] of bindings) {
      root.querySelectorAll(`[${attribute}]`).forEach((element) => {
        const value = t(element.getAttribute(attribute));
        if (target === "textContent") element.textContent = value;
        else element.setAttribute(target, value);
      });
    }

    root.querySelectorAll("[data-i18n-locale-select]").forEach((select) => {
      select.value = localePreference;
      if (select.dataset.i18nBound === "true") return;
      select.dataset.i18nBound = "true";
      select.addEventListener("change", () => setLocale(select.value));
    });
  }

  async function loadDictionary(locale) {
    if (dictionaries[locale]) return dictionaries[locale];
    const response = await fetch(new URL(`locales/${locale}.json`, runtimeBaseUrl), {
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Unable to load ${locale} translations`);
    const dictionary = await response.json();
    if (!dictionary || Array.isArray(dictionary) || typeof dictionary !== "object") {
      throw new Error(`Invalid ${locale} translation dictionary`);
    }
    dictionaries[locale] = dictionary;
    return dictionary;
  }

  async function ensureDictionary(locale) {
    if (dictionaries[locale]) return;
    try {
      await loadDictionary(locale);
    } catch (error) {
      // English is always loaded first, so a missing file degrades to English
      // instead of leaving the interface keyed.
      console.warn(error);
    }
  }

  function applyLocale() {
    activeLocale = resolveLocale(localePreference);
    document.documentElement.lang = activeLocale;
    translate();
    window.dispatchEvent(
      new CustomEvent("app:localechange", {
        detail: { locale: activeLocale, preference: localePreference },
      }),
    );
  }

  /** Only the base dictionary and the visitor's language are fetched up front. */
  async function initialize() {
    await ensureDictionary(FALLBACK_LOCALE);
    const initial = resolveLocale(localePreference);
    if (initial !== FALLBACK_LOCALE) await ensureDictionary(initial);
    initialized = true;
    applyLocale();
    return activeLocale;
  }

  async function setLocale(preference) {
    await ready;
    localePreference =
      preference === "system" ? "system" : normalizeLocale(preference);
    savePreference(localePreference);
    await ensureDictionary(resolveLocale(localePreference));
    applyLocale();
    return activeLocale;
  }

  const ready = initialize();
  window.appI18n = {
    getLocale: () => activeLocale,
    getPreference: () => localePreference,
    supported: SUPPORTED_LOCALES,
    ready,
    setLocale,
    t,
    translate,
  };

  window.addEventListener("languagechange", () => {
    if (localePreference !== "system") return;
    ensureDictionary(resolveLocale("system")).then(() => {
      if (initialized && localePreference === "system") applyLocale();
    });
  });
})();
