import type { CatalogDoc } from "../catalog";
import { fromSpec, type Spec } from "../spec";
import { SPECS } from "../specs";
import type { Template } from "../types";
import { appealAppk } from "./appeal-appk";
import { claimDebt } from "./claim-debt";
import { powerOfAttorney } from "./power-of-attorney";

/** Шаблоны, написанные вручную (со своими расчётами). У них id не совпадает с id документа. */
export const LEGACY: Template[] = [claimDebt, appealAppk, powerOfAttorney];

export const TEMPLATES: Template[] = [...LEGACY, ...SPECS.map((s: Spec) => fromSpec(s))];

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

/** id конструктора для документа каталога, если он есть. */
export function templateFor(d: CatalogDoc): string | undefined {
  return d.template ?? (getTemplate(d.id) ? d.id : undefined);
}
