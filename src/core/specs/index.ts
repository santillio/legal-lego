import type { Spec } from "../spec";
import { APPLICATIONS } from "./applications";
import { CLAIMS } from "./claims";
import { REQUESTS } from "./requests";

export const SPECS: Spec[] = [...CLAIMS, ...REQUESTS, ...APPLICATIONS];
