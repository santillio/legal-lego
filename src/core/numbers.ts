/**
 * Числа прописью для юридических документов.
 * Правило оформления: после цифр — расшифровка в скобках, «167 (сто шестьдесят семь)».
 * lang 'ru' — русские документы, 'kk' — казахские («167 (бір жүз алпыс жеті)»).
 */

export type Lang = "ru" | "kk";
export type Forms = readonly [one: string, few: string, many: string];

const RU = {
  units: [
    ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"],
    ["", "одна", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"],
  ],
  teens: ["десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"],
  tens: ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"],
  hundreds: ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"],
  groups: [
    null,
    { forms: ["тысяча", "тысячи", "тысяч"] as Forms, fem: true },
    { forms: ["миллион", "миллиона", "миллионов"] as Forms, fem: false },
    { forms: ["миллиард", "миллиарда", "миллиардов"] as Forms, fem: false },
    { forms: ["триллион", "триллиона", "триллионов"] as Forms, fem: false },
    { forms: ["квадриллион", "квадриллиона", "квадриллионов"] as Forms, fem: false },
    { forms: ["квинтиллион", "квинтиллиона", "квинтиллионов"] as Forms, fem: false },
    { forms: ["секстиллион", "секстиллиона", "секстиллионов"] as Forms, fem: false },
    { forms: ["септиллион", "септиллиона", "септиллионов"] as Forms, fem: false },
    { forms: ["октиллион", "октиллиона", "октиллионов"] as Forms, fem: false },
    { forms: ["нониллион", "нониллиона", "нониллионов"] as Forms, fem: false },
    { forms: ["дециллион", "дециллиона", "дециллионов"] as Forms, fem: false },
  ],
  zero: "ноль",
};

const KK = {
  units: ["", "бір", "екі", "үш", "төрт", "бес", "алты", "жеті", "сегіз", "тоғыз"],
  tens: ["", "он", "жиырма", "отыз", "қырық", "елу", "алпыс", "жетпіс", "сексен", "тоқсан"],
  groups: [null, "мың", "миллион", "миллиард", "триллион", "квадриллион", "квинтиллион", "секстиллион", "септиллион", "октиллион", "нониллион", "дециллион"],
  zero: "нөл",
};

/** Выбор формы слова по числу: 1 день, 2 дня, 5 дней. */
export function plural(n: number, forms: Forms): string {
  const m = Math.abs(Math.trunc(n)) % 100;
  const d = m % 10;
  if (m > 10 && m < 20) return forms[2];
  if (d === 1) return forms[0];
  if (d > 1 && d < 5) return forms[1];
  return forms[2];
}

function triadRu(n: number, fem: boolean): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const out: string[] = [];
  if (h) out.push(RU.hundreds[h]);
  if (r >= 10 && r < 20) out.push(RU.teens[r - 10]);
  else {
    if (r >= 20) out.push(RU.tens[Math.floor(r / 10)]);
    if (r % 10) out.push(RU.units[fem ? 1 : 0][r % 10]);
  }
  return out.join(" ");
}

function triadKk(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const out: string[] = [];
  if (h) out.push(h > 1 ? `${KK.units[h]} жүз` : "жүз");
  if (r >= 10) out.push(KK.tens[Math.floor(r / 10)]);
  if (r % 10) out.push(KK.units[r % 10]);
  return out.join(" ");
}

/** Сколько цифр в целой части можно написать прописью: до дециллионов включительно (10^36 − 1). */
export const MAX_DIGITS = 36;

/** Число, разобранное без потери точности: знак, цифры целой части, цифры дробной. */
export interface Decimal {
  neg: boolean;
  int: string;
  frac: string;
}

/**
 * Разбор числа из поля или из кода: «254 000», «254000,50», «-1.5», «1e21», 12.5, 10n.
 * Строки разбираются как строки (без потери точности на огромных суммах). Не число — null.
 */
export function parseDecimal(value: number | bigint | string): Decimal | null {
  if (typeof value === "bigint") return { neg: value < 0n, int: (value < 0n ? -value : value).toString(), frac: "" };
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    const abs = Math.abs(value);
    // Без экспоненты: до 1e21 toFixed точен до заданных знаков, выше — целое через BigInt.
    const [i, f = ""] = abs < 1e21 ? abs.toFixed(6).split(".") : [BigInt(abs).toString(), ""];
    return norm({ neg: value < 0, int: i, frac: f });
  }
  const s = String(value).replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  const m = s.match(/^([-+])?(\d*)(?:\.(\d*))?$/);
  if (m && (m[2] || m[3])) return norm({ neg: m[1] === "-", int: m[2] || "0", frac: m[3] ?? "" });
  // Экспонента («1e21», «2.5E-3») — через Number.
  if (/^[-+]?(\d+\.?\d*|\.\d+)e[-+]?\d+$/i.test(s)) return parseDecimal(Number(s));
  return null;
}

/** Число из поля для расчётов: «254 000,50» → 254000.5; не число — 0. */
export function toNumber(value: string | undefined | null): number {
  const d = parseDecimal(value ?? "");
  const n = d ? Number(`${d.neg ? "-" : ""}${d.int}.${d.frac || "0"}`) : 0;
  return Number.isFinite(n) ? n : 0;
}

function norm(d: Decimal): Decimal {
  const int = d.int.replace(/^0+(?=\d)/, "");
  const frac = d.frac.replace(/0+$/, "");
  return { neg: d.neg && (int !== "0" || frac !== ""), int, frac };
}

/** Можно ли написать число прописью: это число и в целой части не больше MAX_DIGITS цифр. */
export function canSpell(value: number | bigint | string): boolean {
  const d = parseDecimal(value);
  return !!d && d.int.length <= MAX_DIGITS;
}

/** Последние три цифры строки — для выбора формы слова. */
const tail3 = (digits: string) => Number(digits.slice(-3));

function spellDigits(digits: string, fem: boolean, lang: Lang): string {
  if (/^0*$/.test(digits)) return lang === "kk" ? KK.zero : RU.zero;
  const padded = digits.padStart(Math.ceil(digits.length / 3) * 3, "0");
  const triads: number[] = [];
  for (let i = 0; i < padded.length; i += 3) triads.push(Number(padded.slice(i, i + 3)));
  const parts: string[] = [];
  triads.forEach((t, i) => {
    const g = triads.length - 1 - i;
    if (!t) return;
    if (lang === "kk") {
      const name = KK.groups[g];
      parts.push(name ? `${triadKk(t)} ${name}` : triadKk(t));
    } else {
      const grp = RU.groups[g];
      const text = triadRu(t, grp ? grp.fem : fem);
      parts.push(grp ? `${text} ${plural(t, grp.forms)}` : text);
    }
  });
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Целое число прописью (дробная часть отбрасывается). fem — женский род для единиц («одна», «две»).
 * Отрицательное — со словом «минус». Не число или больше MAX_DIGITS цифр — RangeError (проверка: canSpell).
 */
export function words(value: number | bigint | string, opts: { fem?: boolean; lang?: Lang } = {}): string {
  const { fem = false, lang = "ru" } = opts;
  const d = parseDecimal(value);
  if (!d || d.int.length > MAX_DIGITS) throw new RangeError("Число нельзя написать прописью");
  const text = spellDigits(d.int, fem, lang);
  return d.neg && d.int !== "0" ? `минус ${text}` : text;
}

/** «4850000» → «4 850 000». */
const groupDigits = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/** «4 850 000 (четыре миллиона восемьсот пятьдесят тысяч) теңге 00 тиын»; в казахском — «(төрт миллион сегіз жүз елу мың)». */
export function moneyWords(amount: number | bigint | string, lang: Lang = "ru"): string {
  const d = parseDecimal(amount) ?? { neg: false, int: "0", frac: "" };
  // Тиыны — до сотых, с округлением по третьему знаку.
  let all = BigInt(d.int + d.frac.padEnd(2, "0").slice(0, 2));
  if (Number(d.frac[2] ?? 0) >= 5) all += 1n;
  const str = all.toString().padStart(3, "0");
  const int = str.slice(0, -2).replace(/^0+(?=\d)/, "");
  const cents = str.slice(-2);
  const minus = d.neg && all > 0n ? "-" : "";
  // Слишком большие суммы — только цифрами: пропись не помещается в документ (анкета предупреждает).
  if (int.length > MAX_DIGITS) return `${minus}${groupDigits(int)} теңге ${cents} тиын`;
  const w = spellDigits(int, false, lang);
  return `${minus}${groupDigits(int)} (${minus && int !== "0" ? "минус " : ""}${w}) теңге ${cents} тиын`;
}

/** Целое из поля или кода для счёта («10», «1 000») или null. */
function integer(value: number | bigint | string): Decimal | null {
  const d = parseDecimal(value);
  return d && !d.frac ? d : null;
}

/** «1000» → «1 000», остальное как есть. */
export function formatInt(value: number | bigint | string): string {
  const d = integer(value);
  return d ? `${d.neg ? "-" : ""}${d.int.length > 4 ? groupDigits(d.int) : d.int}` : String(value);
}

/**
 * «15 (пятнадцать) рабочих дней» — именительный падеж.
 * В казахском после числа существительное не меняется: forms — одна форма, «15 (он бес) жұмыс күні».
 * Не целое или слишком длинное — цифрами, без прописи.
 */
export function countWords(n: number | bigint | string, forms: Forms | string, fem = false, lang: Lang = "ru"): string {
  const d = integer(n);
  if (!d || d.int.length > MAX_DIGITS) return `${String(n)} ${typeof forms === "string" ? forms : forms[2]}`;
  const num = formatInt(n);
  if (typeof forms === "string") return `${num} (${words(n, { lang })}) ${forms}`;
  return `${num} (${words(n, { fem, lang })}) ${plural(tail3(d.int), forms)}`;
}

const FRACTION_KK = ["", "оннан", "жүзден", "мыңнан"];

/** Целая и дробная (до трёх знаков) части для прописи дробей; null — нельзя. */
function decimalParts(value: number | bigint | string): { intPart: string; frac: string; minus: string; i: string } | null {
  const d = parseDecimal(value);
  if (!d || d.int.length > MAX_DIGITS) return null;
  const frac = d.frac.slice(0, 3).replace(/0+$/, "");
  const neg = d.neg && (d.int !== "0" || frac !== "");
  return { intPart: `${neg ? "-" : ""}${d.int}`, frac, minus: neg ? "минус " : "", i: d.int };
}

/** Десятичная дробь по-казахски: «0,1 (нөл бүтін оннан бір)». */
function decimalWordsKk(value: number | bigint | string): string {
  const p = decimalParts(value);
  if (!p) return String(value);
  const { intPart, frac, minus, i } = p;
  if (!frac) return `${intPart} (${minus}${spellDigits(i, false, "kk")})`;
  return `${intPart},${frac} (${minus}${spellDigits(i, false, "kk")} бүтін ${FRACTION_KK[frac.length]} ${spellDigits(frac, false, "kk")})`;
}

/** Порядковое числительное по-казахски: последнее слово получает -ыншы/-інші/-ншы/-нші. */
function ordinalKk(n: number): string {
  const w = words(n, { lang: "kk" }).split(" ");
  const last = w.pop()!;
  const ORD: Record<string, string> = {
    бір: "бірінші", екі: "екінші", үш: "үшінші", төрт: "төртінші", бес: "бесінші", алты: "алтыншы", жеті: "жетінші", сегіз: "сегізінші", тоғыз: "тоғызыншы",
    он: "оныншы", жиырма: "жиырмасыншы", отыз: "отызыншы", қырық: "қырқыншы", елу: "елуінші", алпыс: "алпысыншы", жетпіс: "жетпісінші", сексен: "сексенінші", тоқсан: "тоқсаныншы",
    жүз: "жүзінші", мың: "мыңыншы", миллион: "миллионыншы",
  };
  return [...w, ORD[last] ?? last].join(" ");
}

const MONTHS_KK = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];

/** «2026 жылғы 8 желтоқсан» прописью: «екі мың жиырма алтыншы жылғы сегізінші желтоқсан». */
export function dateWordsKk(d: Date): string {
  return `${ordinalKk(d.getFullYear())} жылғы ${ordinalKk(d.getDate())} ${MONTHS_KK[d.getMonth()]}`;
}

const FRACTION: Record<number, Forms> = {
  1: ["десятая", "десятых", "десятых"],
  2: ["сотая", "сотых", "сотых"],
  3: ["тысячная", "тысячных", "тысячных"],
};

/** «0,1 (ноль целых одна десятая)»; до трёх знаков после запятой. */
export function decimalWords(value: number | bigint | string, lang: Lang = "ru"): string {
  if (lang === "kk") return decimalWordsKk(value);
  const p = decimalParts(value);
  if (!p) return String(value);
  const { intPart, frac, minus, i } = p;
  if (!frac) return `${intPart} (${minus}${spellDigits(i, false, "ru")})`;
  const f = Number(frac);
  const whole = `${minus}${spellDigits(i, true, "ru")} ${plural(tail3(i), ["целая", "целых", "целых"])}`;
  return `${intPart},${frac} (${whole} ${spellDigits(frac, true, "ru")} ${plural(f, FRACTION[frac.length])})`;
}

const ORD = {
  units: ["", "перв", "втор", "трет", "четвёрт", "пят", "шест", "седьм", "восьм", "девят"],
  teens: ["десят", "одиннадцат", "двенадцат", "тринадцат", "четырнадцат", "пятнадцат", "шестнадцат", "семнадцат", "восемнадцат", "девятнадцат"],
  tens: ["", "", "двадцат", "тридцат", "сороков", "пятидесят", "шестидесят", "семидесят", "восьмидесят", "девяност"],
};

/** Порядковое числительное в родительном падеже (1–99): «восьмого», «двадцать шестого». */
export function ordinalGenitive(n: number): string {
  if (n < 1 || n > 99) throw new RangeError("ordinalGenitive: 1–99");
  if (n < 10) return ORD.units[n] + (n === 3 ? "ьего" : "ого");
  if (n < 20) return ORD.teens[n - 10] + "ого";
  const d = Math.floor(n / 10);
  const u = n % 10;
  return u ? `${RU.tens[d]} ${ordinalGenitive(u)}` : `${ORD.tens[d]}ого`;
}

const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

/** «восьмого декабря две тысячи двадцать шестого года» */
export function dateWords(d: Date): string {
  const y = d.getFullYear();
  const r = y % 100;
  // Прописью — годы 2000–2099; иначе год цифрами: «восьмого декабря 2150 года».
  if (y < 2000 || y > 2099) return `${ordinalGenitive(d.getDate())} ${MONTHS_GEN[d.getMonth()]} ${y} года`;
  const year = r === 0 ? "двухтысячного" : `${words(y - r)} ${ordinalGenitive(r)}`;
  return `${ordinalGenitive(d.getDate())} ${MONTHS_GEN[d.getMonth()]} ${year} года`;
}

/* ----- родительный падеж (ревью v2, SYS-3): «в течение 3 (трёх) рабочих дней», «не более 10 (десяти) процентов» ----- */

const GEN = {
  units: [
    ["", "одного", "двух", "трёх", "четырёх", "пяти", "шести", "семи", "восьми", "девяти"],
    ["", "одной", "двух", "трёх", "четырёх", "пяти", "шести", "семи", "восьми", "девяти"],
  ],
  teens: ["десяти", "одиннадцати", "двенадцати", "тринадцати", "четырнадцати", "пятнадцати", "шестнадцати", "семнадцати", "восемнадцати", "девятнадцати"],
  tens: ["", "", "двадцати", "тридцати", "сорока", "пятидесяти", "шестидесяти", "семидесяти", "восьмидесяти", "девяноста"],
  hundreds: ["", "ста", "двухсот", "трёхсот", "четырёхсот", "пятисот", "шестисот", "семисот", "восьмисот", "девятисот"],
  zero: "ноля",
};

function triadGen(n: number, fem: boolean): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const out: string[] = [];
  if (h) out.push(GEN.hundreds[h]);
  if (r >= 10 && r < 20) out.push(GEN.teens[r - 10]);
  else {
    if (r >= 20) out.push(GEN.tens[Math.floor(r / 10)]);
    if (r % 10) out.push(GEN.units[fem ? 1 : 0][r % 10]);
  }
  return out.join(" ");
}

/** Группа после числительного в родительном: «одной тысячи», «двух тысяч», «пяти миллионов». */
const genGroup = (forms: Forms): Forms => (forms[0] === "тысяча" ? ["тысячи", "тысяч", "тысяч"] : [forms[1], forms[2], forms[2]]);

function spellDigitsGen(digits: string, fem: boolean): string {
  if (/^0*$/.test(digits)) return GEN.zero;
  const padded = digits.padStart(Math.ceil(digits.length / 3) * 3, "0");
  const triads: number[] = [];
  for (let i = 0; i < padded.length; i += 3) triads.push(Number(padded.slice(i, i + 3)));
  const parts: string[] = [];
  triads.forEach((t, i) => {
    if (!t) return;
    const grp = RU.groups[triads.length - 1 - i];
    const text = triadGen(t, grp ? grp.fem : fem);
    parts.push(grp ? `${text} ${plural(t, genGroup(grp.forms))}` : text);
  });
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/** Целое прописью в родительном падеже: «трёх», «двадцати одного», «одной тысячи пятисот». */
export function wordsGen(value: number | bigint | string, fem = false): string {
  const d = parseDecimal(value);
  if (!d || d.int.length > MAX_DIGITS) throw new RangeError("Число нельзя написать прописью");
  const text = spellDigitsGen(d.int, fem);
  return d.neg && d.int !== "0" ? `минус ${text}` : text;
}

/** «3 (трёх) рабочих дней», «1 (одного) месяца»; forms — родительный: [ед., мн., мн.]. */
export function countWordsGen(n: number | bigint | string, forms: Forms): string {
  const d = integer(n);
  if (!d || d.int.length > MAX_DIGITS) return `${String(n)} ${forms[2]}`;
  return `${formatInt(n)} (${wordsGen(n)}) ${plural(tail3(d.int), forms)}`;
}

/** «до 3 200 000 (трёх миллионов двухсот тысяч) теңге 00 тиын». */
export function moneyWordsGen(amount: number | bigint | string): string {
  const nom = moneyWords(amount, "ru");
  const m = nom.match(/^(-?[\d ]+) \((?:минус )?[^)]*\) (теңге \d\d тиын)$/);
  if (!m) return nom;
  const d = parseDecimal(m[1].replace(/ /g, ""))!;
  return `${m[1]} (${d.neg ? "минус " : ""}${spellDigitsGen(d.int, false)}) ${m[2]}`;
}

const FRACTION_GEN: Record<number, Forms> = {
  1: ["десятой", "десятых", "десятых"],
  2: ["сотой", "сотых", "сотых"],
  3: ["тысячной", "тысячных", "тысячных"],
};

/** «0,1 (ноля целых одной десятой)», «10 (десяти)». */
export function decimalWordsGen(value: number | bigint | string): string {
  const p = decimalParts(value);
  if (!p) return String(value);
  const { intPart, frac, minus, i } = p;
  if (!frac) return `${intPart} (${minus}${spellDigitsGen(i, false)})`;
  const whole = `${minus}${spellDigitsGen(i, true)} ${plural(tail3(i), ["целой", "целых", "целых"])}`;
  return `${intPart},${frac} (${whole} ${spellDigitsGen(frac, true)} ${plural(Number(frac), FRACTION_GEN[frac.length])})`;
}
