import type { Template } from "../types";
import { appealAppk } from "./appeal-appk";
import { claimDebt } from "./claim-debt";
import { powerOfAttorney } from "./power-of-attorney";

export const TEMPLATES: Template[] = [claimDebt, appealAppk, powerOfAttorney];

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
