/**
 * Декларативные шаблоны. Документ описывается спецификацией (кто, кому, поля, текст),
 * а движок превращает её в Template: анкету, проверки и блоки документа.
 *
 * Разметка текста:
 *   {key}          значение поля или пометка «не заполнено»
 *   {key:money}    «4 850 000 (четыре миллиона …) теңге 00 тиын», жирным
 *   {key:date}     «15.10.2026»
 *   {key:days}     «10 (десять) календарных дней»; :wdays — рабочих; :months — месяцев; :years — лет
 *   {key:num}      «3 (три)»
 *   {key:pct}      «0,1 (ноль целых одна десятая) процента»
 *   [[normId]]     сноска на норму из реестра норм
 *   [[Q:normId]]   «В соответствии с п. 1 ст. 272 Гражданского кодекса РК: «цитата»» + сноска + пометка «проверить»;
 *   [[q:normId]]   то же со строчной буквы
 *   {key:gen}      ФИО в родительном падеже (:dat — дательном, :ins — творительном, :acc — винительном); организации не склоняются
 *   {key:days.gen} число с единицей в родительном падеже: «в течение 3 (трёх) рабочих дней», «не более 10 (десяти) процентов»;
 *                  так же :wdays.gen, :months.gen, :years.gen, :num.gen, :pct.gen, :money.gen
 *   {g:key:приобрёл|приобрела}         форма по полу лица из поля key (ФИО; пол — по отчеству, ИИН, фамилии);
 *   {g:key:именуемый|именуемая|именуемое} третья форма — для организации (ТОО, АО — «именуемое»);
 *                  пол не определить — «приобрёл(а)», «именуемый(ая, ое)»
 *   {key:list}     (отдельной строкой) — нумерованный список из строк поля
 * Условия в начале абзаца или пункта:
 *   "?key …"  — только если поле заполнено (для флажка — отмечено);
 *   "!key …"  — только если поле пустое.
 *   "# …"     — заголовок раздела (для договоров и решений).
 * Внутри строки: "?key текст?" — текст только при заполненном поле.
 * Вид документа (Spec.variant): "@a|b …" — абзац только для видов a или b; можно сочетать: "@a ?key …".
 *   "&person:key …" / "&org:key …" — только если в поле key человек (ИП тоже) / организация (ТОО, АО…).
 *   [[!]]          пометка «проверить» в тексте: срок или формулировка не сверены.
 * Вычисляемые значения (Spec.derive): {rest:money} — остаток долга и т. п.; в анкете их нет.
 */
import { formatRu, parseISO } from "./dates";
import { declineName, isOrgName, partyGender } from "./decline";
import { catT, getDoc } from "./catalog";
import { L, tr, type Lang } from "./i18n";
import { canSpell, countWords, countWordsGen, dateWords, dateWordsKk, decimalWords, decimalWordsGen, formatInt, MAX_DIGITS, moneyWords, moneyWordsGen, parseDecimal, plural, words, wordsGen } from "./numbers";
import { NORMS, needsCheck, normKk, type Norm, type NormId } from "./norms";
import { checkIinBin } from "./validators";
import { matchWhen } from "./doc";
import type { Block, CalcItem, Field, FieldGroup, FormData, Run, Template, Warning } from "./types";

export type PartyKind = "org" | "person" | "any";

export interface Party {
  /** Подпись группы в анкете: «Заявитель», «Истец», «Работник». */
  role: string;
  kind: PartyKind;
  /** Пример для кнопки «Пример». */
  ex?: Partial<Record<"name" | "id" | "addr" | "contacts" | "signer" | "head", string>>;
  /** Нужен ли блок контактов. */
  contacts?: boolean;
  /** Нужна ли строка «кому (должность, ФИО)» у адресата. */
  head?: boolean;
  /** Адрес необязателен. */
  noAddr?: boolean;
  /** ИИН/БИН необязателен (например, у госоргана). */
  noId?: boolean;
}

export interface VariantOption {
  value: string;
  label: string;
  /** Заголовок документа для этого вида (по умолчанию — общий heading). */
  heading?: string[];
  /** Правовое основание для этого вида (по умолчанию — общее basis). */
  basis?: NormId[];
  /** Роли сторон для этого вида (по-русски; перевод — по словарю): [from, to]. */
  roles?: [string, string?];
}

export interface Spec {
  /**
   * Составной документ («отпуск, перевод, увольнение»): выбор вида в анкете.
   * Абзацы с префиксом «@вид », поля с when: "variant:вид", нормы и заголовок — только для выбранного вида.
   */
  variant?: { label?: string; options: VariantOption[] };
  /** id документа в каталоге; он же id шаблона. */
  doc: string;
  /** Короткое название (для файла и шапки), по умолчанию — из каталога. */
  title?: string;
  description?: string;
  /** letter — письмо адресату; court — документ в суд/орган с участниками; act — договор, решение, приказ, доверенность. */
  form: "letter" | "court" | "act";
  heading: string[];
  from: Party;
  to?: Party;
  /** Для court: суд или орган и подписи ролей. */
  court?: { label: string; ex: string; fromRole?: string; toRole?: string; caseNo?: boolean; price?: boolean };
  groups: FieldGroup[];
  body: string[];
  /** Просительная часть: заголовок и пункты. */
  ask?: { title: string; items: string[] };
  /** Приложения: поле со списком, по строке на документ. */
  attachments?: string;
  /** Как направлено (для писем): блок способа направления. */
  delivery?: boolean;
  /** Нумерация разделов «1.» и пунктов «1.1.» (договоры). */
  numbered?: boolean;
  /** Блок «Реквизиты и подписи сторон» с банковскими реквизитами (договоры). */
  requisites?: boolean;
  /**
   * Правовое основание: нормы с цитатами, которые вставляются в текст абзацами
   * «В соответствии с … : «…»». В договорах — после первого пункта, в остальных — перед просительной частью.
   */
  basis?: NormId[];
  /** Подписи есть в самом тексте (протоколы): общий блок подписи не добавляется. */
  selfSigned?: boolean;
  /** Строки после подписи: «С приказом ознакомлен(а)…», «Главный бухгалтер…». */
  after?: string[];
  /** Дата документа прописью (доверенности). */
  dateInWords?: boolean;
  /** Подпись второй стороны (договоры, соглашения). */
  twoSides?: boolean;
  calc?: (d: FormData) => CalcItem[];
  check?: (d: FormData) => Warning[];
  /** Язык документа; по умолчанию русский. Казахская версия собирается через localizeSpec. */
  lang?: Lang;
  /** Русский текст тела: по нему считается место вставки правового основания (строки совпадают с body). */
  ruBody?: string[];
  /** Вычисляемые значения: в тексте как обычные поля ({rest:money}), в анкете их нет. Пустая строка — значения нет. */
  derive?: Record<string, { label: string; value: (d: FormData) => string }>;
}

const langOf = (spec: Spec): Lang => spec.lang ?? "ru";

/* ----- общие поля ----- */

const PRESET = {
  org: { name: "ТОО «Алтын Сауда»", id: "210440012348", addr: "г. Алматы, пр. Абая, 150, оф. 12", contacts: "+7 727 355 0101, office@altynsauda.kz", signer: "Директор А. Б. Сапаров" },
  org2: { name: "ТОО «Нур Строй Сервис»", id: "190340098761", addr: "г. Астана, ул. Сыганак, 25", contacts: "+7 717 255 0202, info@nurstroy.kz", signer: "Директор Е. К. Жумабеков" },
  person: { name: "Сейтказина Динара Маратовна", id: "880214400120", addr: "г. Караганда, ул. Ерубаева, 40, кв. 7", contacts: "+7 701 555 0142, d.seitkazina@example.kz", signer: "Д. М. Сейтказина" },
  person2: { name: "Ахметов Ерлан Серикович", id: "850302300127", addr: "г. Караганда, пр. Бухар-Жырау, 12, кв. 45", contacts: "+7 705 111 2233", signer: "Е. С. Ахметов" },
};

function partyFields(p: "from" | "to", party: Party, fallback: keyof typeof PRESET, twoSides = false, selfSigned = false, lang: Lang = "ru"): FieldGroup {
  const ex = { ...PRESET[party.kind === "person" ? (p === "from" ? "person" : "person2") : party.kind === "org" ? (p === "from" ? "org" : "org2") : fallback], ...party.ex };
  const idLabel = party.kind === "person" ? "ИИН" : party.kind === "org" ? "БИН" : "ИИН / БИН";
  const role = party.role.replace(/\s*\(.*\)$/, "");
  const nameWhat = party.kind === "person" ? "ФИО" : party.kind === "org" ? "наименование" : "наименование или ФИО";
  const fields: Field[] = [
    { key: `${p}Name`, label: party.kind === "person" ? "ФИО полностью" : party.kind === "org" ? "Наименование" : "Наименование или ФИО", blank: lang === "kk" ? `${tr(role, lang).toLowerCase()}: ${tr(nameWhat, lang)}` : `${role.toLowerCase()}: ${nameWhat}`, type: "text", example: ex.name, required: true, placeholder: party.kind === "person" ? "Фамилия Имя Отчество" : party.kind === "org" ? "Организационно-правовая форма и наименование: ТОО «…»" : "ФИО полностью или наименование организации" },
  ];
  if (!party.noId) fields.push({ key: `${p}Id`, label: idLabel, type: party.kind === "person" ? "iin" : "bin", example: ex.id, required: p === "from", placeholder: `${idLabel}: 12 цифр` });
  if (!party.noAddr) fields.push({ key: `${p}Addr`, label: "Адрес", type: "text", example: ex.addr, required: true, placeholder: "Город, улица, дом, квартира или офис" });
  if (party.head) fields.push({ key: `${p}Head`, label: "Кому (должность, ФИО руководителя)", type: "text", example: ex.head ?? "", placeholder: "Например: Директору Сапарову А. Б.", hint: "Необязательно. Если пусто, в шапке будет только наименование" });
  if (party.contacts) fields.push({ key: `${p}Contacts`, label: "Телефон, e-mail", type: "text", example: ex.contacts, placeholder: "Телефон, e-mail" });
  if (p === "from" && party.kind !== "person" && !selfSigned) fields.push({ key: "signer", label: "Подписант (должность, ФИО)", type: "text", example: ex.signer, required: party.kind === "org", hint: party.kind === "any" ? "Для физлица можно оставить пустым" : undefined, placeholder: "Должность, инициалы и фамилия" });
  if (p === "to" && twoSides && party.kind !== "person" && !party.head) fields.push({ key: "toSigner", label: "Подписант (для двусторонних документов)", type: "text", example: ex.signer, hint: party.kind === "any" ? "Для физлица можно оставить пустым" : undefined, placeholder: "Должность, инициалы и фамилия" });
  return trGroup({ title: party.role, fields }, lang);
}

/** Перевод подписей, подсказок и заголовков группы анкеты. */
export function trGroup(g: FieldGroup, lang: Lang): FieldGroup {
  if (lang === "ru") return g;
  return { title: tr(g.title, lang), fields: g.fields.map((f) => ({ ...f, label: tr(f.label, lang), placeholder: f.placeholder && tr(f.placeholder, lang), hint: f.hint && tr(f.hint, lang) })) };
}

const META: FieldGroup = {
  title: "Документ",
  fields: [
    { key: "city", label: "Город", type: "text", example: "Алматы", placeholder: "Город составления документа" },
    { key: "date", label: "Дата", type: "date" },
  ],
};

/* ----- разметка ----- */

function labelOf(spec: Spec, key: string): string {
  if (spec.derive?.[key]) return tr(spec.derive[key].label, langOf(spec));
  for (const g of allGroups(spec)) for (const f of g.fields) if (f.key === key) return f.blank ?? f.label.replace(/^([А-ЯЁӘҒҚҢӨҰҮҺІA-Z])(?=[а-яёәғқңөұүһіa-z])/, (c) => c.toLowerCase());
  return key;
}

function filled(d: FormData, key: string) {
  return !!(d[key] ?? "").trim();
}

/** Разбирает строку разметки в runs. */
export function runs(spec: Spec, d: FormData, text: string): Run[] {
  const lang = langOf(spec);
  // Вставка внутри строки: «?key текст?» — текст выводится, только если поле заполнено.
  text = text.replace(/\?(\w+)([^?]*)\?/g, (_, key: string, inner: string) => (filled(d, key) ? inner : ""));
  // Формы по полу: «{g:fromName:приобрёл|приобрела}», для организаций — третья форма.
  text = text.replace(/\{g:(\w+):([^{}]+)\}/g, (_, key: string, forms: string) => genderForm(d, key, forms.split("|")));
  const out: Run[] = [];
  const re = /\{(\w+)(?::(\w+)(?:\.(gen))?)?\}|\[\[(?:([Qq]):)?(\w+|!)\]\]/g;
  let last = 0;
  for (let m; (m = re.exec(text)); ) {
    if (m.index > last) out.push(text.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[5] === "!") {
      out.push({ flag: lang === "kk" ? "тексеру" : "проверить" });
      continue;
    }
    if (m[5]) {
      if (!(m[5] in NORMS)) continue;
      if (m[4]) out.push(...quoteRuns(m[5] as NormId, m[4] === "Q", lang));
      else out.push({ norm: m[5] as NormId });
      continue;
    }
    const [key, fmt] = [m[1], m[2]];
    // Родительный падеж: явный «.gen» или предлог перед числом («в течение», «не более», «до» …).
    const gen = lang === "ru" && (m[3] === "gen" || (NUMERIC.has(fmt) && GEN_BEFORE.test(text.slice(Math.max(0, m.index - 40), m.index))));
    const raw = (d[key] ?? "").trim();
    if (!raw) {
      out.push({ blank: labelOf(spec, key), field: key });
      continue;
    }
    // «254 000», «254000,50», «-1.5» — разбор без потери точности (огромные суммы тоже).
    const num = parseDecimal(raw);
    const int = num && !num.frac ? raw : null;
    // Вычисляемое значение не правится в документе: у него нет поля в анкете.
    const derived = !!spec.derive?.[key];
    const t = (text: string, bold?: boolean) => out.push(derived ? (bold ? { text, bold } : { text }) : bold ? { text, bold, field: key } : { text, field: key });
    // Любой ввод показывается хотя бы как есть: ошибка прописи не должна ронять документ.
    try {
      switch (fmt) {
        case "money":
          t(num ? (gen ? moneyWordsGen(raw) : moneyWords(raw, lang)) : raw, !!num);
          break;
        case "date":
          t(formatRu(parseISO(raw)) || raw);
          break;
        case "datewords": {
          const dt = parseISO(raw);
          t(dt ? `${formatRu(dt)} (${lang === "kk" ? dateWordsKk(dt) : dateWords(dt)})` : raw);
          break;
        }
        case "days":
        case "wdays":
        case "months":
        case "years":
          t(int ? (gen ? countWordsGen(int, GEN_UNITS[fmt]) : countWords(int, L[lang].units[fmt], false, lang)) : raw);
          break;
        case "num":
          t(int && canSpell(int) ? `${formatInt(int)} (${gen ? wordsGen(int) : words(int, { lang })})` : raw);
          break;
        case "pct":
          t(num ? `${gen ? decimalWordsGen(raw) : decimalWords(raw, lang)} ${lang === "kk" ? "пайыз" : !num.frac.slice(0, 3).replace(/0+$/, "") ? plural(Number(num.int.slice(-3)), gen ? ["процента", "процентов", "процентов"] : ["процент", "процента", "процентов"]) : "процента"}` : raw);
          break;
        case "gen":
        case "dat":
        case "ins":
        case "acc": {
          // ФИО в падеже (только русский текст и только для людей): «от Тұрарова Санжара».
          const declined = lang === "ru" ? declineName(raw, fmt, d[key.replace(/Name$/, "Id")]) : raw;
          out.push(declined !== raw ? { text: declined, field: key, own: "case" } : { text: raw, field: key });
          break;
        }
        default:
          t(raw);
      }
    } catch {
      t(raw);
    }
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const NUMERIC = new Set(["money", "days", "wdays", "months", "years", "num", "pct"]);
/** После этих слов числительное — в родительном: «в течение 3 (трёх) рабочих дней», «не более 10 (десяти) процентов», «до 500 000 (пятисот тысяч)». */
const GEN_BEFORE = /(?:^|[\s(])(?:в течение|на протяжении|не более|не менее|не свыше|не позднее|свыше|более|менее|до|около|в пределах)\s+$/i;

/** Единицы после числительного в родительном падеже: «одного рабочего дня», «трёх рабочих дней». */
const GEN_UNITS = {
  days: ["календарного дня", "календарных дней", "календарных дней"],
  wdays: ["рабочего дня", "рабочих дней", "рабочих дней"],
  months: ["месяца", "месяцев", "месяцев"],
  years: ["года", "лет", "лет"],
} as const;

/**
 * Форма по полу лица из поля key: forms = [муж, жен] или [муж, жен, ср. для организации].
 * Пол не определить — общая запись по старому образцу: «приобрёл(а)», «именуемый(ая, ое)».
 */
function genderForm(d: FormData, key: string, forms: string[]): string {
  const [m, f = m, n] = forms;
  const g = partyGender(d[key] ?? "", d[key.replace(/Name$/, "Id")]);
  if (g === "m") return m;
  if (g === "f") return f;
  if (g === "n" && n) return n;
  // «приобрёл» + «приобрела» → «приобрёл(а)»; «именуемый» + «именуемая» + «именуемое» → «именуемый(ая, ое)».
  const e = (x: string) => x.replace(/ё/g, "е").toLowerCase();
  const tail = (x: string) => { let i = 0; while (i < m.length && e(m)[i] === e(x)[i]) i++; return x.slice(i); };
  return `${m}(${[f, n].filter((x): x is string => !!x).map(tail).join(", ")})`;
}

/** «В соответствии с п. 1 ст. 272 Гражданского кодекса РК: «…»» + сноска + пометка «проверить». */
export function quoteRuns(id: NormId, capital = true, lang: Lang = "ru"): Run[] {
  const n: Norm = NORMS[id];
  if (!n.cite || !n.quote) return [{ norm: id }];
  if (lang === "kk") {
    // «Қазақстан Республикасы Азаматтық кодексінің 272-бабының 1-тармағына сәйкес: «…»».
    const k = normKk(id);
    const cite = k.cite ?? n.cite;
    const out: Run[] = [`${capital ? cite.charAt(0).toUpperCase() + cite.slice(1) : cite} сәйкес: «${k.quote ?? n.quote}»`, { norm: id }];
    if (needsCheck(n, "kk") || !k.quote) out.push({ flag: "тексеру" });
    return out;
  }
  // «в соответствии со ст. 268», но «с п. 1 ст. 272», «с ч. 1 ст. 8».
  const prep = /^ст\./.test(n.cite) ? "со" : "с";
  const out: Run[] = [`${capital ? "В" : "в"} соответствии ${prep} ${n.cite}: «${n.quote}»`, { norm: id }];
  if (needsCheck(n)) out.push({ flag: "проверить" });
  return out;
}

/** Условие в начале строки: "?key …" / "!key …". Возвращает текст без условия или null. */
function cond(d: FormData, line: string): string | null {
  for (;;) {
    const v = line.match(/^@([\w|]+)\s+/);
    if (v) {
      if (!v[1].split("|").includes(d.variant ?? "")) return null;
      line = line.slice(v[0].length);
      continue;
    }
    const k = line.match(/^&(person|org):(\w+)\s+/);
    if (k) {
      const v = (d[k[2]] ?? "").trim();
      // Пока поле пустое, показываем вариант для человека (так анкета и начинается).
      if ((k[1] === "org") !== (!!v && isOrgName(v))) return null;
      line = line.slice(k[0].length);
      continue;
    }
    const m = line.match(/^([?!])(\w+)\s+/);
    if (!m) return line;
    const ok = m[1] === "?" ? filled(d, m[2]) : !filled(d, m[2]);
    if (!ok) return null;
    line = line.slice(m[0].length);
  }
}

/** Спецификация с ролями сторон выбранного вида документа. */
function withVariant(spec: Spec, d: FormData): Spec {
  const r = spec.variant?.options.find((o) => o.value === d.variant)?.roles ?? spec.variant?.options[0].roles;
  if (!r) return spec;
  return { ...spec, from: { ...spec.from, role: r[0] }, to: spec.to && r[1] ? { ...spec.to, role: r[1] } : spec.to };
}

/** Заголовок с учётом выбранного вида документа. */
function headingOf(spec: Spec, d: FormData): string[] {
  return spec.variant?.options.find((o) => o.value === d.variant)?.heading ?? spec.heading;
}

function allGroups(spec: Spec): FieldGroup[] {
  const lang = langOf(spec);
  const T = (x: string) => tr(x, lang);
  const groups: FieldGroup[] = [];
  if (spec.variant) {
    groups.push({
      title: T("Вид документа"),
      fields: [{ key: "variant", label: spec.variant.label ?? T("Что составляем"), type: "select", options: spec.variant.options.map((o) => ({ value: o.value, label: o.label })), hint: T("От выбора зависят текст, нормы и поля анкеты"), example: spec.variant.options[0].value }],
    });
  }
  if (spec.court) {
    groups.push({
      title: T(spec.court.label),
      fields: [
        { key: "court", label: T(spec.court.label), type: "text", example: spec.court.ex, required: true, placeholder: lang === "kk" ? `Толық атауы, барыс септігінде: ${T(spec.court.label).toLowerCase()}` : `Полное наименование: ${spec.court.label.toLowerCase()}` },
        ...(spec.court.caseNo ? [{ key: "caseNo", label: T("Номер дела"), type: "text", example: "7599-26-00-2/1452", placeholder: T("Номер дела, например 7599-26-00-2/1452") } as Field] : []),
      ],
    });
  }
  groups.push(partyFields("from", spec.from, "org", false, spec.selfSigned, lang));
  if (spec.to) groups.push(partyFields("to", spec.to, "org2", !!(spec.twoSides || spec.requisites), false, lang));
  groups.push(...spec.groups.map((g) => trGroup(g, lang)));
  if (spec.requisites) {
    groups.push({
      title: T("Банковские реквизиты"),
      fields: [
        { key: "fromBank", label: `${T(spec.from.role)}: ${lang === "kk" ? "банк, IBAN, БСК" : "банк, IBAN, БИК"}`, type: "text", example: "АО «Банк Пример», IBAN KZ12 3456 7890 1234 5678, БИК PRMRKZKA", placeholder: T("Банк, IBAN KZ…, БИК, Кбе") },
        ...(spec.to ? [{ key: "toBank", label: `${T(spec.to.role)}: ${lang === "kk" ? "банк, IBAN, БСК" : "банк, IBAN, БИК"}`, type: "text", example: "АО «Банк Второй», IBAN KZ98 7654 3210 9876 5432, БИК SCNDKZKA", placeholder: T("Банк, IBAN KZ…, БИК, Кбе") } as Field] : []),
      ],
    });
  }
  const meta: FieldGroup = { ...META, fields: [...META.fields] };
  if (spec.attachments !== undefined) meta.fields.push({ key: "attachments", label: "Приложения (по одному на строку)", type: "textarea", example: spec.attachments });
  if (spec.delivery) meta.fields.push({ key: "delivery", label: "Способ направления", type: "text", example: "заказным письмом с уведомлением о вручении", hint: "Уведомление действует, когда получение можно доказать" });
  groups.push(trGroup(meta, lang));
  return groups;
}

function partyLines(d: FormData, p: "from" | "to", party: Party, spec: Spec, withRole?: string): Run[][] {
  const lines: Run[][] = [];
  const name = runs(spec, d, `{${p}Name}`);
  lines.push(withRole ? [{ text: `${tr(withRole, langOf(spec))}: `, bold: true }, ...name] : name);
  if (!party.noId && (p === "from" || filled(d, `${p}Id`))) lines.push([`${idLabel(party, langOf(spec))} `, ...runs(spec, d, `{${p}Id}`)]);
  if (!party.noAddr) lines.push(runs(spec, d, `{${p}Addr}`));
  if (party.contacts && filled(d, `${p}Contacts`)) lines.push(runs(spec, d, `{${p}Contacts}`));
  return lines;
}

function header(spec: Spec, d: FormData): Block[] {
  if (spec.form === "letter") {
    const lines: Run[][] = [];
    if (spec.to) {
      if (spec.to.head && filled(d, "toHead")) lines.push(runs(spec, d, "{toHead}"));
      lines.push(...partyLines(d, "to", spec.to, spec));
      lines.push([""]);
    }
    // «от Сейтказина Динара…» требует родительного падежа, поэтому пишем роль: «Заявитель: …».
    const from = partyLines(d, "from", spec.from, spec, spec.from.role.replace(/\s*\(.*\)$/, ""));
    lines.push(...from);
    return [{ kind: "address", lines }];
  }
  if (spec.form === "court") {
    const c = spec.court!;
    const lines: Run[][] = [[L[langOf(spec)].to, ...runs(spec, d, "{court}")].filter((r) => r !== ""), [""]];
    lines.push(...partyLines(d, "from", spec.from, spec, c.fromRole ?? spec.from.role));
    if (spec.to) {
      lines.push([""]);
      lines.push(...partyLines(d, "to", spec.to, spec, c.toRole ?? spec.to.role));
    }
    if (c.caseNo && filled(d, "caseNo")) lines.push([""], [L[langOf(spec)].caseNo, ...runs(spec, d, "{caseNo}")]);
    if (c.price && filled(d, "price")) lines.push([""], [L[langOf(spec)].price, ...runs(spec, d, "{price:money}")]);
    return [{ kind: "address", lines }];
  }
  return [];
}

/** Тело с вставленным правовым основанием (см. Spec.basis). */
function basisLines(spec: Spec): string[] {
  const opts = spec.variant?.options;
  if (!opts?.some((o) => o.basis)) return (spec.basis ?? []).map((id) => `[[Q:${id}]].`);
  // Норма выводится только для видов, к которым относится.
  const of = (o: VariantOption) => o.basis ?? spec.basis ?? [];
  const ids = [...new Set(opts.flatMap(of))];
  return ids.map((id) => `@${opts.filter((o) => of(o).includes(id)).map((o) => o.value).join("|")} [[Q:${id}]].`);
}

function bodyWithBasis(spec: Spec): string[] {
  const basis = basisLines(spec);
  if (!basis.length) return spec.body;
  // Место вставки ищется по русскому тексту; строки перевода стоят на тех же местах.
  const body = [...(spec.ruBody ?? spec.body)];
  if (spec.numbered) {
    const first = body.findIndex((l) => l.startsWith("# "));
    // После первого пункта раздела; у разных видов документа первый пункт свой — пропускаем все варианты.
    let at = first >= 0 ? first + 2 : body.length;
    if (first >= 0) {
      const seen = new Set<string>();
      at = first + 1;
      for (let i = first + 1; i < body.length; i++) {
        const v = body[i].match(/^@([\w|]+) /)?.[1].split("|");
        if (i > first + 1 && (!v || v.some((x) => seen.has(x)))) break;
        v?.forEach((x) => seen.add(x));
        at = i + 1;
        if (!v) break;
      }
    }
    body.splice(Math.min(at, body.length), 0, ...basis);
  } else if (spec.ask) body.push(...basis);
  else {
    // Перед выводом и требованием («На основании изложенного…», «Прошу…»), иначе — перед последним абзацем.
    const numbered = body.findIndex((l, i) => i > 0 && /^(@[\w|]+ )?([?!]\w+ )?\d+\. /.test(l));
    const demand = numbered > 0 ? numbered : body.findIndex((l, i) => i > 0 && /^(@[\w|]+ )?([?!]\w+ )?(На основании|С учётом изложенного|Учитывая изложенное|В связи с изложенным|Прошу|Просим|Требую|Требуем|Предлагаю|Предлагаем)/.test(l));
    // Без требования — в конец текста, но выше строк подписи («Председатель ______»).
    let end = body.length;
    while (end > 1 && /_{4,}/.test(body[end - 1])) end--;
    const at = demand > 0 ? demand : end;
    body.splice(at, 0, ...basis);
  }
  if (!spec.ruBody) return body;
  // Тот же порядок для перевода: вставляем основание по найденному индексу.
  const at = body.indexOf(basis[0]);
  const out = [...spec.body];
  out.splice(at, 0, ...basis);
  return out;
}

function bodyBlocks(spec: Spec, d: FormData): Block[] {
  const out: Block[] = [];
  let sec = 0;
  let item = 0;
  for (const raw of bodyWithBasis(spec)) {
    let line = cond(d, raw);
    if (line === null) continue;
    if (spec.numbered) {
      if (line.startsWith("# ")) {
        sec += 1;
        item = 0;
        line = `# ${sec}. ${line.slice(2)}`;
      } else if (sec > 0 && !/^\{\w+:list\}$/.test(line)) {
        item += 1;
        line = `${sec}.${item}. ${line}`;
      }
    }
    const list = line.match(/^\{(\w+):list\}$/);
    if (list) {
      const items = (d[list[1]] ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
      out.push(items.length ? { kind: "list", ordered: true, items: items.map((x) => [{ text: x, field: list[1] }]) } : { kind: "p", runs: [{ blank: labelOf(spec, list[1]), field: list[1] }] });
      continue;
    }
    if (line.startsWith("# ")) out.push({ kind: "p", runs: [{ text: spec.numbered ? line.slice(2).toUpperCase() : line.slice(2), bold: true }], align: "left" });
    else out.push({ kind: "p", runs: runs(spec, d, line) });
  }
  if (spec.ask) {
    const items = spec.ask.items.map((i) => cond(d, i)).filter((x): x is string => x !== null);
    if (items.length) {
      out.push({ kind: "p", runs: [{ text: spec.ask.title, bold: true }], align: "left" });
      out.push({ kind: "list", ordered: true, items: items.map((i) => runs(spec, d, i)) });
    }
  }
  return out;
}

function countSections(spec: Spec, d: FormData): number {
  return bodyWithBasis(spec).map((l) => cond(d, l)).filter((l) => l?.startsWith("# ")).length;
}

function tail(spec: Spec, d: FormData): Block[] {
  const lang = langOf(spec);
  const S = L[lang];
  const out: Block[] = [];
  const att = (d.attachments ?? "").split("\n").map((s) => s.replace(/^\s*[-–—•\d.)]+\s*/, "").trim()).filter(Boolean);
  if (att.length) {
    out.push({ kind: "p", runs: [{ text: S.attachments, bold: true }], align: "left" });
    out.push({ kind: "list", ordered: true, items: att.map((a): Run[] => [{ text: a, field: "attachments" }]) });
  }
  if (spec.delivery && filled(d, "delivery")) {
    const [a, , c] = S.sent("");
    out.push({ kind: "p", runs: [a, ...runs(spec, d, "{delivery}"), c], align: "left" });
  }

  // Реквизиты стороны: наименование, ИИН/БИН, адрес, банк, контакты и место для подписи.
  const side = (p: "from" | "to", role: string, party: Party, stamp: string): Block[] => {
    const lines: Run[][] = [[{ text: tr(role, lang), bold: true }], runs(spec, d, `{${p}Name}`)];
    if (!party.noId) lines.push([`${idLabel(party, lang)}: `, ...runs(spec, d, `{${p}Id}`)]);
    if (!party.noAddr) lines.push([S.address, ...runs(spec, d, `{${p}Addr}`)]);
    if (spec.requisites) lines.push([S.bank, ...runs(spec, d, `{${p}Bank}`)]);
    if (party.contacts) lines.push([S.contacts, ...runs(spec, d, `{${p}Contacts}`)]);
    const signer = p === "from" ? "signer" : "toSigner";
    const hasSigner = party.kind !== "person" && (p === "from" || !party.head);
    return [
      ...lines.map((l): Block => ({ kind: "p", runs: l, align: "left" })),
      { kind: "sign", left: hasSigner && filled(d, signer) ? runs(spec, d, `{${signer}}`) : runs(spec, d, `{${p}Name}`), right: stamp },
    ];
  };
  if (spec.twoSides && spec.to) {
    const title = spec.requisites ? `${spec.numbered ? `${countSections(spec, d) + 1}. ` : ""}${S.sidesTitle.toUpperCase()}` : S.sidesTitle;
    out.push({ kind: "p", runs: [{ text: title, bold: true }], align: "left" });
    // «М. П.» — только у организации: у физлица печати нет.
    const stamp = (party: Party) => (spec.requisites && party.kind !== "person" ? S.stamp : "______________");
    out.push(...side("from", spec.from.role, spec.from, stamp(spec.from)), ...side("to", spec.to.role, spec.to, stamp(spec.to)));
  } else {
    // В документах-актах (доверенность, решение, приказ) реквизиты сторон, которых нет в тексте, выводятся отдельной строкой.
    if (spec.form === "act") {
      const used = usedKeys(spec);
      for (const [p, party] of [["from", spec.from], ["to", spec.to]] as const) {
        if (!party) continue;
        const parts: Run[][] = [];
        if (!used.has(`${p}Name`)) parts.push(runs(spec, d, `{${p}Name}`));
        if (!party.noId && !used.has(`${p}Id`)) parts.push([`${idLabel(party, lang)} `, ...runs(spec, d, `{${p}Id}`)]);
        if (!party.noAddr && !used.has(`${p}Addr`)) parts.push([S.addressLow, ...runs(spec, d, `{${p}Addr}`)]);
        if (party.contacts && !used.has(`${p}Contacts`)) parts.push([S.contactsLow, ...runs(spec, d, `{${p}Contacts}`)]);
        if (!parts.length) continue;
        if (used.has(`${p}Name`)) parts.unshift(runs(spec, d, `{${p}Name}`));
        out.push({ kind: "p", runs: [{ text: `${tr(party.role.replace(/\s*\(.*\)$/, ""), lang)}: `, bold: true }, ...parts.flatMap((x, i) => (i ? [", ", ...x] : x))], align: "left" });
      }
    }
    const who = spec.from.kind === "person" || !filled(d, "signer") ? runs(spec, d, "{fromName}") : runs(spec, d, "{signer}");
    if (!spec.selfSigned) out.push({ kind: "sign", left: who, right: "______________" });
  }
  for (const raw of spec.after ?? []) {
    const line = cond(d, raw);
    if (line !== null) out.push({ kind: "p", runs: runs(spec, d, line), align: "left" });
  }
  if (spec.form !== "act") out.push({ kind: "p", runs: placeDate(spec, d, "{date:date}"), align: "left" });
  return out;
}

const idLabel = (party: Party, lang: Lang = "ru") => L[lang].id[party.kind];

/** «г. Алматы, 08.12.2026» / «Алматы қ., 08.12.2026». */
function placeDate(spec: Spec, d: FormData, date: string): Run[] {
  return langOf(spec) === "kk" ? [...runs(spec, d, "{city}"), " қ., ", ...runs(spec, d, date)] : ["г. ", ...runs(spec, d, "{city}"), ", ", ...runs(spec, d, date)];
}

/** Ключи полей, которые спецификация выводит в тексте. */
function usedKeys(spec: Spec): Set<string> {
  const text = [...spec.body, ...(spec.ask?.items ?? []), ...(spec.after ?? [])].join("\n");
  return new Set([...text.matchAll(/\{(\w+)(?::[\w.]+)?\}|[?!](\w+)/g)].map((m) => m[1] ?? m[2]));
}

/** Казахский текст документа: заголовок, тело, просительная часть, строки после подписи. */
export interface KkSpec {
  /** Подпись выбора вида и названия видов (по value); заголовки видов. */
  variant?: { label?: string; options: Record<string, { label: string; heading?: string[] }> };
  title?: string;
  heading: string[];
  body: string[];
  ask?: { title: string; items: string[] };
  after?: string[];
  attachments?: string;
}

/** Казахская версия спецификации. Подписи анкеты переводятся словарём, текст — из KkSpec. */
export function localizeSpec(spec: Spec, kk: KkSpec): Spec {
  return {
    ...spec,
    lang: "kk",
    title: kk.title,
    heading: kk.heading,
    description: spec.description && tr(spec.description, "kk"),
    variant: spec.variant && {
      label: kk.variant?.label ?? (spec.variant.label && tr(spec.variant.label, "kk")),
      options: spec.variant.options.map((o) => ({ ...o, label: kk.variant?.options[o.value]?.label ?? o.label, heading: o.heading && (kk.variant?.options[o.value]?.heading ?? o.heading) })),
    },
    body: kk.body,
    ruBody: spec.body,
    ask: spec.ask && kk.ask,
    after: kk.after ?? spec.after,
    attachments: spec.attachments === undefined ? undefined : kk.attachments ?? spec.attachments,
  };
}

export function fromSpec(spec: Spec): Template {
  const doc = getDoc(spec.doc);
  if (!doc) throw new Error(`Нет документа ${spec.doc} в каталоге`);
  const lang = langOf(spec);
  const groups = allGroups(withVariant(spec, {}));
  // Анкета по виду документа: при разных ролях сторон меняются заголовки групп и подписи пустых мест.
  const byVariant = new Map<string, FieldGroup[]>();
  const groupsFor = (d: FormData) => {
    if (!spec.variant?.options.some((o) => o.roles)) return groups;
    const v = d.variant ?? "";
    if (!byVariant.has(v)) byVariant.set(v, allGroups(withVariant(spec, d)));
    return byVariant.get(v)!;
  };
  return {
    id: spec.doc,
    title: spec.title ?? catT(doc.title, lang),
    category: doc.cat,
    description: spec.description ?? catT(doc.req, lang),
    lang,
    groups,
    groupsFor,
    calc: spec.calc && (lang === "ru" ? spec.calc : (d) => spec.calc!(d).map((c) => ({ label: tr(c.label, lang), value: tr(c.value, lang) }))),
    validate: (d) => {
      const w: Warning[] = [];
      const missing = groupsFor(d).flatMap((g) => g.fields).filter((f) => f.required && matchWhen(d, f.when) && !filled(d, f.key)).length;
      if (missing) w.push({ level: "warning", text: `Не заполнено обязательных полей: ${missing}. Они подсвечены в документе.` });
      for (const g of groupsFor(d))
        for (const f of g.fields)
          if ((f.type === "iin" || f.type === "bin") && filled(d, f.key)) {
            const e = checkIinBin(d[f.key], f.label);
            if (e) w.push({ level: "error", text: `${g.title}: ${tr(e, lang)}` });
          }
      // Правило оформления: суммы в свободном тексте тоже с расшифровкой прописью.
      const shown = groupsFor(d).map((g) => ({ ...g, fields: g.fields.filter((f) => matchWhen(d, f.when)) }));
      const bare = shown.flatMap((g) => g.fields).filter((f) => (f.type === "text" || f.type === "textarea") && /\d[\d\s]*\d\s*теңге(?!\s*\d)/.test(d[f.key] ?? "") && !/\d\s*\(/.test(d[f.key] ?? ""));
      if (bare.length) w.push({ level: "warning", text: `Суммы в полях «${bare.map((f) => f.label).join("», «")}» без расшифровки прописью. Правило: «167 (сто шестьдесят семь)».` });
      // Сроки и проценты тоже: «10 дней» → «10 (десять) календарных дней».
      const UNIT = /(?:^|[^\d.,/№-])(\d+)\s+(?:дн(?:я|ей|ь)(?![а-яё])|(?:календарн|рабоч)[а-яё]* дн|месяц[а-яё]*|лет(?![а-яё])|год(?:а|ов)?(?![а-яё])|процент[а-яё]*|час(?:а|ов)?(?![а-яё])|сут(?:ок|ки)(?![а-яё])|недел[а-яё]*)/gi;
      const bareTerms = shown.flatMap((g) => g.fields).filter((f) => {
        if (f.type !== "text" && f.type !== "textarea") return false;
        for (const m of (d[f.key] ?? "").matchAll(UNIT)) if (!/^(19|20)\d\d$/.test(m[1])) return true;
        return false;
      });
      if (bareTerms.length) w.push({ level: "warning", text: `Сроки или проценты в полях «${bareTerms.map((f) => f.label).join("», «")}» без расшифровки прописью: пишите «10 (десять) календарных дней».` });
      // Числа: не число — подсказка; слишком длинное для прописи — подсказка (в тексте останутся цифры).
      const nums = shown.flatMap((g) => g.fields).filter((f) => f.type === "number" && filled(d, f.key));
      const notNum = nums.filter((f) => !parseDecimal(d[f.key]));
      if (notNum.length) w.push({ level: "warning", text: `В полях «${notNum.map((f) => f.label).join("», «")}» нужно число цифрами, например 254000 или 254 000,50.` });
      const tooBig = nums.filter((f) => parseDecimal(d[f.key]) && !canSpell(d[f.key]));
      if (tooBig.length) w.push({ level: "warning", text: `Числа в полях «${tooBig.map((f) => f.label).join("», «")}» слишком большие для прописи (больше ${MAX_DIGITS} цифр): в документе они будут только цифрами.` });
      const all = [...w, ...(spec.check?.(d) ?? [])];
      return lang === "ru" ? all : all.map((x) => ({ ...x, text: tr(x.text, lang) }));
    },
    build: (d0) => {
      // Поля, скрытые для выбранного вида документа, в текст не попадают, даже если заполнены раньше.
      const d = { ...d0 };
      for (const g of groups) for (const f of g.fields) if (!matchWhen(d0, f.when)) d[f.key] = "";
      for (const [k, x] of Object.entries(spec.derive ?? {})) d[k] = x.value(d);
      const sv = withVariant(spec, d);
      const blocks: Block[] = [...header(sv, d), { kind: "title", lines: headingOf(sv, d) }];
      if (sv.form === "act") blocks.push({ kind: "p", runs: placeDate(sv, d, sv.dateInWords ? "{date:datewords}" : "{date:date}"), align: "left" });
      return [...blocks, ...bodyBlocks(sv, d), ...tail(sv, d)];
    },
  };
}
