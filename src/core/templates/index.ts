import type { CatalogDoc } from "../catalog";
import type { Lang } from "../i18n";
import { fromSpec, localizeSpec, type Spec } from "../spec";
import { SPECS } from "../specs";
import { KK_SPECS } from "../specs/kk";
import type { Template } from "../types";
import { appealAppk, appealAppkKk } from "./appeal-appk";
import { claimDebt, claimDebtKk } from "./claim-debt";
import { powerOfAttorney, powerOfAttorneyKk } from "./power-of-attorney";

/** Шаблоны, написанные вручную (со своими расчётами). У них id не совпадает с id документа. */
export const LEGACY: Template[] = [claimDebt, appealAppk, powerOfAttorney];
const LEGACY_KK: Template[] = [claimDebtKk, appealAppkKk, powerOfAttorneyKk];

export const TEMPLATES: Template[] = [...LEGACY, ...SPECS.map((s: Spec) => fromSpec(s))];

/** Казахские версии: у каждой спецификации есть перевод текста (проверяется тестом). */
export const TEMPLATES_KK: Template[] = [...LEGACY_KK, ...SPECS.filter((s) => KK_SPECS[s.doc]).map((s) => fromSpec(localizeSpec(s, KK_SPECS[s.doc])))];

export function getTemplate(id: string, lang: Lang = "ru"): Template | undefined {
  return (lang === "kk" ? TEMPLATES_KK.find((t) => t.id === id) : undefined) ?? TEMPLATES.find((t) => t.id === id);
}

/** id конструктора для документа каталога, если он есть. */
export function templateFor(d: CatalogDoc): string | undefined {
  return d.template ?? (getTemplate(d.id) ? d.id : undefined);
}
