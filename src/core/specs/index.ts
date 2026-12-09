import type { Spec } from "../spec";
import { BASIS } from "./basis";
import { APPLICATIONS } from "./applications";
import { CIVIL } from "./civil";
import { CLAIMS } from "./claims";
import { COMPLAINTS } from "./complaints";
import { CONTRACTS } from "./contracts";
import { CORPORATE } from "./corporate";
import { CRIMINAL } from "./criminal";
import { INTERNAL } from "./internal";
import { NOTICES } from "./notices";
import { POA } from "./poa";
import { REQUESTS } from "./requests";

export const SPECS: Spec[] = [...CLAIMS, ...REQUESTS, ...APPLICATIONS, ...COMPLAINTS, ...CIVIL, ...CRIMINAL, ...NOTICES, ...POA, ...CONTRACTS, ...CORPORATE, ...INTERNAL].map((s) => ({ ...s, basis: s.basis ?? BASIS[s.doc] }));
