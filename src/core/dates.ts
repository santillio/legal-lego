/**
 * Даты и сроки. Все даты — локальные, без времени (YYYY-MM-DD).
 * Рабочие дни: пн–пт за вычетом праздничных выходных РК.
 */

export function parseISO(s: string | undefined | null): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getMonth() === m - 1 ? dt : null;
}

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatRu(d: Date | null): string {
  if (!d || Number.isNaN(d.getTime())) return "";
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

/**
 * Праздничные выходные дни РК (MM-DD).
 * [проверить] Перечень по Закону «О праздниках в РК» и ТК; дату Дня Конституции
 * сверить после вступления в силу Конституции 2026 года.
 */
const FIXED_HOLIDAYS = ["01-01", "01-02", "03-08", "03-21", "03-22", "03-23", "05-01", "05-07", "05-09", "07-06", "08-30", "10-25", "12-16"];

/** Первый день Курбан айта по годам; утверждается постановлением Правительства. [проверить] */
const MOVABLE_HOLIDAYS: Record<number, string[]> = {
  2026: ["2026-05-27"],
  2027: ["2027-05-16"],
};

function holidaySet(year: number): Set<string> {
  const set = new Set<string>();
  const base = [...FIXED_HOLIDAYS.map((md) => `${year}-${md}`), ...(MOVABLE_HOLIDAYS[year] ?? [])];
  for (const iso of base) {
    set.add(iso);
    // Праздник в выходной переносится на следующий рабочий день (ТК РК). [проверить статью]
    const d = parseISO(iso)!;
    const wd = d.getDay();
    if (wd === 0 || wd === 6) {
      let next = addDays(d, wd === 6 ? 2 : 1);
      while (set.has(toISO(next))) next = addDays(next, 1);
      set.add(toISO(next));
    }
  }
  return set;
}

const cache = new Map<number, Set<string>>();
export function isWorkingDay(d: Date): boolean {
  const wd = d.getDay();
  if (wd === 0 || wd === 6) return false;
  const y = d.getFullYear();
  if (!cache.has(y)) cache.set(y, holidaySet(y));
  return !cache.get(y)!.has(toISO(d));
}

/** Срок в рабочих днях: отсчёт со следующего дня после события. */
export function addWorkingDays(start: Date, n: number): Date {
  let d = new Date(start);
  let left = n;
  while (left > 0) {
    d = addDays(d, 1);
    if (isWorkingDay(d)) left--;
  }
  return d;
}
