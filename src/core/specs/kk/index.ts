import type { KkSpec } from "../../spec";
import { CLAIMS_KK } from "./claims";
import { REQUESTS_KK } from "./requests";
import { COMPLAINTS_KK } from "./complaints";
import { CIVIL_KK } from "./civil";
import { CRIMINAL_KK } from "./criminal";
import { POA_KK } from "./poa";
import { CONTRACTS_KK } from "./contracts";
import { CORPORATE_KK } from "./corporate";
import { INTERNAL_KK } from "./internal";

/** Казахские тексты документов по id документа. */
export const KK_SPECS: Record<string, KkSpec> = { ...CLAIMS_KK, ...REQUESTS_KK, ...COMPLAINTS_KK, ...CIVIL_KK, ...CRIMINAL_KK, ...POA_KK, ...CONTRACTS_KK, ...CORPORATE_KK, ...INTERNAL_KK };
