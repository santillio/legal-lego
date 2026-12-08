/**
 * Проверка ИИН/БИН РК: 12 цифр и контрольный разряд.
 * Алгоритм: веса 1..11, остаток от деления на 11; если 10 — веса 3..11,1,2;
 * если снова 10 — номер недействителен.
 */
export function isValidIinBin(value: string): boolean {
  if (!/^\d{12}$/.test(value)) return false;
  const d = value.split("").map(Number);
  const w1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const w2 = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2];
  let c = w1.reduce((s, w, i) => s + w * d[i], 0) % 11;
  if (c === 10) {
    c = w2.reduce((s, w, i) => s + w * d[i], 0) % 11;
    if (c === 10) return false;
  }
  return c === d[11];
}

export function checkIinBin(value: string | undefined, label: string): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (!/^\d{12}$/.test(v)) return `${label}: должно быть 12 цифр.`;
  if (!isValidIinBin(v)) return `${label}: не сходится контрольная цифра, проверьте номер.`;
  return null;
}

/** Генерирует корректный по контрольной сумме номер из 11 цифр (для примеров и тестов). */
export function withCheckDigit(first11: string): string | null {
  for (let c = 0; c <= 9; c++) if (isValidIinBin(first11 + c)) return first11 + c;
  return null;
}
