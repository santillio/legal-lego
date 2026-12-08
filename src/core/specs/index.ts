import type { Spec } from "../spec";
import { APPLICATIONS } from "./applications";
import { CIVIL } from "./civil";
import { CLAIMS } from "./claims";
import { COMPLAINTS } from "./complaints";
import { CRIMINAL } from "./criminal";
import { REQUESTS } from "./requests";

export const SPECS: Spec[] = [...CLAIMS, ...REQUESTS, ...APPLICATIONS, ...COMPLAINTS, ...CIVIL, ...CRIMINAL];
