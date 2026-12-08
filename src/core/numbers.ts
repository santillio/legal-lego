/**
 * Числа прописью для юридических документов.
 * Правило оформления: после цифр — расшифровка в скобках, «167 (сто шестьдесят семь)».
 * lang 'ru' используется в шаблонах; 'kk' — задел под казахоязычные шаблоны.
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
  ],
  zero: "ноль",
};

const KK = {
  units: ["", "бір", "екі", "үш", "төрт", "бес", "алты", "жеті", "сегіз", "тоғыз"],
  tens: ["", "он", "жиырма", "отыз", "қырық", "елу", "алпыс", "жетпіс", "сексен", "тоқсан"],
  groups: [null, "мың", "миллион", "миллиард", "триллион"],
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

/** Целое число прописью. fem — женский род для единиц («одна», «две»). */
export function words(value: number, opts: { fem?: boolean; lang?: Lang } = {}): string {
  const { fem = false, lang = "ru" } = opts;
  let n = Math.floor(Math.abs(value));
  if (!Number.isSafeInteger(n)) throw new RangeError("Число слишком велико для прописи");
  if (n === 0) return lang === "kk" ? KK.zero : RU.zero;
  const parts: string[] = [];
  let g = 0;
  while (n > 0) {
    const t = n % 1000;
    if (t) {
      if (lang === "kk") {
        const name = KK.groups[g];
        parts.unshift(name ? `${triadKk(t)} ${name}` : triadKk(t));
      } else {
        const grp = RU.groups[g];
        const text = triadRu(t, grp ? grp.fem : fem);
        parts.unshift(grp ? `${text} ${plural(t, grp.forms)}` : text);
      }
    }
    n = Math.floor(n / 1000);
    g++;
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

const group = (n: number) => new Intl.NumberFormat("ru-RU").format(n).replace(/ | /g, " ");

/** «4 850 000 (четыре миллиона восемьсот пятьдесят тысяч) теңге 00 тиын» */
export function moneyWords(amount: number, currency = "теңге", minor = "тиын"): string {
  const cents = Math.round((Number(amount) || 0) * 100);
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return `${group(whole)} (${words(whole)}) ${currency} ${String(rest).padStart(2, "0")} ${minor}`;
}

/** «15 (пятнадцать) рабочих дней» — именительный падеж. */
export function countWords(n: number, forms: Forms, fem = false): string {
  return `${n} (${words(n, { fem })}) ${plural(n, forms)}`;
}

const FRACTION: Record<number, Forms> = {
  1: ["десятая", "десятых", "десятых"],
  2: ["сотая", "сотых", "сотых"],
  3: ["тысячная", "тысячных", "тысячных"],
};

/** «0,1 (ноль целых одна десятая)»; до трёх знаков после запятой. */
export function decimalWords(value: number): string {
  const [intPart, fracRaw = ""] = String(Number(value) || 0).split(".");
  const i = Number(intPart);
  const frac = fracRaw.slice(0, 3);
  if (!frac) return `${intPart} (${words(i)})`;
  const f = Number(frac);
  const whole = `${words(i, { fem: true })} ${plural(i, ["целая", "целых", "целых"])}`;
  return `${intPart},${frac} (${whole} ${words(f, { fem: true })} ${plural(f, FRACTION[frac.length])})`;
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
  if (y < 2000 || y > 2099) throw new RangeError("dateWords: поддерживаются 2000–2099 годы");
  const year = r === 0 ? "двухтысячного" : `${words(y - r)} ${ordinalGenitive(r)}`;
  return `${ordinalGenitive(d.getDate())} ${MONTHS_GEN[d.getMonth()]} ${year} года`;
}
