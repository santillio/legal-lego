/**
 * Склонение ФИО физического лица в русском тексте: «от Тұраров Санжар Аңсарұлы» → «от Тұрарова Санжара Аңсарұлы».
 * Только для людей: наименования организаций («ТОО «…»», «ИП …») не меняются.
 * Правила покрывают частые русские и казахские ФИО; где правило не уверено — слово остаётся как есть.
 * Пользователь всегда может поправить место в документе вручную (правка «только здесь»).
 */

export type Case = "gen" | "dat" | "ins" | "acc";
export type Gender = "m" | "f";

const CASES: Case[] = ["gen", "dat", "ins", "acc"];
export const isCase = (s: string | undefined): s is Case => !!s && (CASES as string[]).includes(s);

/** Признаки организации или ИП: такое имя не склоняем. */
const ORG = /[«»"“”]|^(ТОО|АО|ИП|ГУ|РГП|РГКП|ГКП|КГП|ОО|ОЮЛ|ПК|ЧУ|ПТ|КТ|ЖШС|АҚ|ЖК|LLP|LLC|Ltd|JSC)\b|\b(товарищество|общество|компания|предприятие|учреждение|управление|департамент|комиссия|суд|банк|филиал|представительство|акимат|министерство|комитет|фонд|кооператив|ассоциация|союз|партнерство|партнёрство)\b/i;

const MALE_PATR = /(вич|ич|[уұ]лы|оглы|уулу)$/i;
const FEMALE_PATR = /(вна|чна|шна|[кқ]ызы|гызы|кизи)$/i;

/** Пол по отчеству, по ИИН (7-я цифра: нечётная — мужской) или по фамилии. */
export function guessGender(name: string, iin?: string): Gender | null {
  const words = name.trim().split(/\s+/);
  const last = words[words.length - 1] ?? "";
  if (words.length >= 3) {
    if (MALE_PATR.test(last)) return "m";
    if (FEMALE_PATR.test(last)) return "f";
  }
  const c = (iin ?? "").replace(/\D/g, "")[6];
  if (c && "135".includes(c)) return "m";
  if (c && "246".includes(c)) return "f";
  const surname = words[0] ?? "";
  if (/(ова|ева|ёва|ина|ына|ская|цкая)$/i.test(surname)) return "f";
  if (/(ов|ев|ёв|ин|ын|ский|цкий)$/i.test(surname)) return "m";
  return null;
}

/** Похоже ли на ФИО человека: 2–4 слова с заглавной буквы (инициалы допустимы), без признаков организации. */
export function looksLikePerson(name: string): boolean {
  const s = name.trim();
  if (!s || ORG.test(s) || /\d/.test(s)) return false;
  const words = s.split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  return words.every((w) => /^[A-ZА-ЯЁӘҒҚҢӨҰҮҺІ][a-zа-яёәғқңөұүһі'-]*\.?([A-ZА-ЯЁӘҒҚҢӨҰҮҺІ]\.)*$/u.test(w));
}

const END: Record<Exclude<Case, "acc">, number> = { gen: 0, dat: 1, ins: 2 };
const pick = (c: Exclude<Case, "acc">, forms: [string, string, string]) => forms[END[c]];
/** После г, к, х, ж, ш, ч, щ пишется «и», а не «ы». */
const yi = (stem: string) => (/[гкхжшчщ]$/i.test(stem) ? "и" : "ы");
/** После ж, ш, ч, щ, ц безударное окончание творительного — «ей». */
const oiEi = (stem: string) => (/[жшчщц]$/i.test(stem) ? "ей" : "ой");

/** Сохраняет регистр: «ИВАНОВ» → «ИВАНОВА». */
function keepCase(word: string, out: string) {
  return word === word.toUpperCase() && word.length > 1 ? out.toUpperCase() : out;
}

function surname(w: string, g: Gender, c: Case): string {
  if (c === "acc") {
    // Винительный: у мужчин совпадает с родительным (одушевлённые), у женщин — «Ахметову», «Жуковскую».
    if (g === "m") return surname(w, g, "gen");
    if (/(ова|ева|ёва|ина|ына)$/i.test(w)) return w.slice(0, -1) + "у";
    if (/(ская|цкая)$/i.test(w)) return w.slice(0, -2) + "ую";
    return w;
  }
  if (g === "m") {
    if (/(ов|ев|ёв|ин|ын)$/i.test(w)) return w + pick(c, ["а", "у", "ым"]);
    if (/(ский|цкий)$/i.test(w)) return w.slice(0, -2) + pick(c, ["ого", "ому", "им"]);
    if (/[аеёиоуыэюя]$/i.test(w) || /(ых|их)$/i.test(w)) return w; // Шевченко, Ли, Черных — не склоняются
    if (/й$/i.test(w)) return w.slice(0, -1) + pick(c, ["я", "ю", "ем"]);
    if (/ь$/i.test(w)) return w.slice(0, -1) + pick(c, ["я", "ю", "ем"]);
    return w + pick(c, ["а", "у", /[жшчщц]$/i.test(w) ? "ем" : "ом"]);
  }
  if (/(ова|ева|ёва|ина|ына)$/i.test(w)) return w.slice(0, -1) + "ой";
  if (/(ская|цкая)$/i.test(w)) return w.slice(0, -2) + "ой";
  return w; // женские фамилии на согласный и прочие — не склоняются
}

function firstName(w: string, g: Gender, c: Case): string {
  if (/[еёиоуыэю]$/i.test(w)) return w; // Али, Мади, Маргулан? (на согласный — ниже)
  if (c === "acc") {
    if (/я$/i.test(w)) return w.slice(0, -1) + "ю"; // Мария → Марию, Илья → Илью
    if (/а$/i.test(w)) return w.slice(0, -1) + "у"; // Динара → Динару
    return g === "m" ? firstName(w, g, "gen") : w; // Ерлан → Ерлана; Айгерим — без изменений
  }
  if (/ия$/i.test(w)) return w.slice(0, -1) + pick(c, ["и", "и", "ей"]);
  if (/я$/i.test(w)) return w.slice(0, -1) + pick(c, ["и", "е", "ей"]);
  if (/а$/i.test(w)) {
    const stem = w.slice(0, -1);
    return stem + pick(c, [yi(stem), "е", oiEi(stem)]);
  }
  if (g === "f") return w; // Айгерим, Жанар — не склоняются
  if (/[йь]$/i.test(w)) return w.slice(0, -1) + pick(c, ["я", "ю", "ем"]);
  return w + pick(c, ["а", "у", /[жшчщц]$/i.test(w) ? "ем" : "ом"]);
}

function patronymic(w: string, g: Gender, c: Case): string {
  if (c === "acc") return g === "m" ? patronymic(w, g, "gen") : /(вна|чна|шна)$/i.test(w) ? w.slice(0, -1) + "у" : w;
  if (g === "m" && /(вич|ич)$/i.test(w)) return w + pick(c, ["а", "у", "ем"]);
  if (g === "f" && /(вна|чна|шна)$/i.test(w)) return w.slice(0, -1) + pick(c, ["ы", "е", "ой"]);
  return w; // Аңсарұлы, Маратқызы — не склоняются
}

/**
 * ФИО в нужном падеже. Порядок слов: фамилия, имя, отчество (или инициалы).
 * Не человек или пол не определить — возвращает как есть.
 */
export function declineName(name: string, c: Case, iin?: string): string {
  // «Ахметов Алихан Ерланович, 12.04.2017 г. р.» — склоняем ФИО до запятой, остальное оставляем.
  const comma = name.indexOf(",");
  if (comma > 0) {
    const head = declineName(name.slice(0, comma), c, iin);
    return head === name.slice(0, comma) ? name : head + name.slice(comma);
  }
  const s = name.trim();
  if (!looksLikePerson(s)) return name;
  const g = guessGender(s, iin);
  if (!g) return name;
  const words = s.split(/\s+/);
  return words
    .map((w, i) => {
      if (/\./.test(w)) return w; // инициалы
      const out = i === 0 ? surname(w, g, c) : i === 1 ? firstName(w, g, c) : patronymic(w, g, c);
      return keepCase(w, out);
    })
    .join(" ");
}

/** Организации по первому слову: «ТОО … именуемое», «компания … именуемая», «банк … именуемый». */
const ORG_N = /^(ТОО|АО|ОО|ГУ|РГП|РГКП|ГКП|КГП|ЧУ|ОЮЛ|ПТ|КТ|ЖШС|АҚ|товарищество|общество|учреждение|предприятие|объединение)(?=[\s«"“,]|$)/i;
const ORG_F = /^(компания|корпорация|организация|ассоциация|комиссия|палата|коллегия|школа|больница)(?=[\s«"“,]|$)/i;
const ORG_M = /^(ПК|кооператив|банк|фонд|комитет|департамент|акимат|союз|центр|филиал|суд|орган)(?=[\s«"“,]|$)/i;

/** Сторона — организация (ТОО, АО, ГУ, «…» в кавычках), а не человек или ИП. */
export function isOrgName(name: string): boolean {
  const s = name.split(",")[0].trim();
  if (!s || /^(ИП|индивидуальный предприниматель)\s/i.test(s)) return false;
  return ORG.test(s) || ORG_N.test(s) || ORG_F.test(s) || ORG_M.test(s);
}

/**
 * Род стороны для согласования («приобрёл/приобрела», «именуемый/именуемая/именуемое»):
 * m, f — человек; n — организация среднего рода (ТОО, АО); null — не определить.
 * ИП — по ФИО предпринимателя, если пол виден, иначе мужской («индивидуальный предприниматель»).
 */
export function partyGender(name: string, iin?: string): Gender | "n" | null {
  const s = name.split(",")[0].trim().replace(/^[«"“]/, "");
  if (!s) return null;
  const ip = s.match(/^(ИП|индивидуальный предприниматель)\s+(.+)$/i);
  if (ip) return guessGender(ip[2].replace(/[«»"“”]/g, ""), iin) ?? "m";
  if (ORG_N.test(s)) return "n";
  if (ORG_F.test(s)) return "f";
  if (ORG_M.test(s)) return "m";
  if (ORG.test(s)) return null;
  return looksLikePerson(s) ? guessGender(s, iin) : null;
}
