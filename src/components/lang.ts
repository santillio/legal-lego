"use client";

import { useSyncExternalStore } from "react";
import type { Lang } from "@/core/i18n";
import { UI_KK } from "@/core/kk/ui";

/** Язык интерфейса: хранится в localStorage, общий для всех страниц и для офлайн-файла. */
const KEY = "lc-kz:lang";
const listeners = new Set<() => void>();

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === "kk" ? "kk" : "ru";
  } catch {
    return "ru";
  }
}

let current: Lang | null = null;
const get = (): Lang => (current ??= read());

export function setLang(l: Lang) {
  current = l;
  try { localStorage.setItem(KEY, l); } catch {}
  document.documentElement.lang = l;
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

/** Подстановки вида {n} в переведённой строке. */
function fill(s: string, vars?: Record<string, string | number>) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

export function uiT(s: string, lang: Lang, vars?: Record<string, string | number>) {
  return fill(lang === "kk" ? UI_KK[s] ?? s : s, vars);
}

export function useLang() {
  const lang = useSyncExternalStore(subscribe, get, () => "ru" as Lang);
  return { lang, setLang, t: (s: string, vars?: Record<string, string | number>) => uiT(s, lang, vars) };
}

