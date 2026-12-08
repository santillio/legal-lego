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
 *   {key:list}     (отдельной строкой) — нумерованный список из строк поля
 * Условия в начале абзаца или пункта:
 *   "?key …"  — только если поле заполнено (для флажка — отмечено);
 *   "!key …"  — только если поле пустое.
 *   "# …"     — заголовок раздела (для договоров и решений).
 * Внутри строки: "?key текст?" — текст только при заполненном поле.
 */
import { formatRu, parseISO } from "./dates";
import { getDoc } from "./catalog";
import { countWords, dateWords, decimalWords, moneyWords, plural, words } from "./numbers";
import { NORMS, type NormId } from "./norms";
import { checkIinBin } from "./validators";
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

export interface Spec {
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
  /** Дата документа прописью (доверенности). */
  dateInWords?: boolean;
  /** Подпись второй стороны (договоры, соглашения). */
  twoSides?: boolean;
  calc?: (d: FormData) => CalcItem[];
  check?: (d: FormData) => Warning[];
}

/* ----- общие поля ----- */

const PRESET = {
  org: { name: "ТОО «Алтын Сауда»", id: "210440012348", addr: "г. Алматы, пр. Абая, 150, оф. 12", contacts: "+7 727 355 0101, office@altynsauda.kz", signer: "Директор А. Б. Сапаров" },
  org2: { name: "ТОО «Нур Строй Сервис»", id: "190340098761", addr: "г. Астана, ул. Сыганак, 25", contacts: "+7 717 255 0202, info@nurstroy.kz", signer: "Директор Е. К. Жумабеков" },
  person: { name: "Сейтказина Динара Маратовна", id: "880214400120", addr: "г. Караганда, ул. Ерубаева, 40, кв. 7", contacts: "+7 701 555 0142, d.seitkazina@example.kz", signer: "Д. М. Сейтказина" },
  person2: { name: "Ахметов Ерлан Серикович", id: "850302300127", addr: "г. Караганда, пр. Бухар-Жырау, 12, кв. 45", contacts: "+7 705 111 2233", signer: "Е. С. Ахметов" },
};

function partyFields(p: "from" | "to", party: Party, fallback: keyof typeof PRESET): FieldGroup {
  const ex = { ...PRESET[party.kind === "person" ? (p === "from" ? "person" : "person2") : party.kind === "org" ? (p === "from" ? "org" : "org2") : fallback], ...party.ex };
  const idLabel = party.kind === "person" ? "ИИН" : party.kind === "org" ? "БИН" : "ИИН / БИН";
  const fields: Field[] = [
    { key: `${p}Name`, label: party.kind === "person" ? "ФИО полностью" : party.kind === "org" ? "Наименование" : "Наименование или ФИО", type: "text", example: ex.name, required: true },
  ];
  if (!party.noId) fields.push({ key: `${p}Id`, label: idLabel, type: party.kind === "person" ? "iin" : "bin", example: ex.id, required: p === "from" });
  if (!party.noAddr) fields.push({ key: `${p}Addr`, label: "Адрес", type: "text", example: ex.addr, required: true });
  if (party.head) fields.push({ key: `${p}Head`, label: "Кому (должность, ФИО руководителя)", type: "text", example: ex.head ?? "" });
  if (party.contacts) fields.push({ key: `${p}Contacts`, label: "Телефон, e-mail", type: "text", example: ex.contacts });
  if (p === "from" && party.kind !== "person") fields.push({ key: "signer", label: "Подписант (должность, ФИО)", type: "text", example: ex.signer, required: party.kind === "org", hint: party.kind === "any" ? "Для физлица можно оставить пустым" : undefined });
  if (p === "to" && party.kind !== "person" && !party.head) fields.push({ key: "toSigner", label: "Подписант (для двусторонних документов)", type: "text", example: ex.signer, hint: party.kind === "any" ? "Для физлица можно оставить пустым" : undefined });
  return { title: party.role, fields };
}

const META: FieldGroup = {
  title: "Документ",
  fields: [
    { key: "city", label: "Город", type: "text", example: "Алматы" },
    { key: "date", label: "Дата", type: "date" },
  ],
};

/* ----- разметка ----- */

const UNITS = {
  days: ["календарный день", "календарных дня", "календарных дней"],
  wdays: ["рабочий день", "рабочих дня", "рабочих дней"],
  months: ["месяц", "месяца", "месяцев"],
  years: ["год", "года", "лет"],
} as const;

function labelOf(spec: Spec, key: string): string {
  for (const g of allGroups(spec)) for (const f of g.fields) if (f.key === key) return f.label.toLowerCase();
  return key;
}

function filled(d: FormData, key: string) {
  return !!(d[key] ?? "").trim();
}

/** Разбирает строку разметки в runs. */
export function runs(spec: Spec, d: FormData, text: string): Run[] {
  // Вставка внутри строки: «?key текст?» — текст выводится, только если поле заполнено.
  text = text.replace(/\?(\w+)([^?]*)\?/g, (_, key: string, inner: string) => (filled(d, key) ? inner : ""));
  const out: Run[] = [];
  const re = /\{(\w+)(?::(\w+))?\}|\[\[(\w+)\]\]/g;
  let last = 0;
  for (let m; (m = re.exec(text)); ) {
    if (m.index > last) out.push(text.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[3]) {
      if (m[3] in NORMS) out.push({ norm: m[3] as NormId });
      continue;
    }
    const [key, fmt] = [m[1], m[2]];
    const raw = (d[key] ?? "").trim();
    if (!raw) {
      out.push({ blank: labelOf(spec, key) });
      continue;
    }
    const n = Number(raw.replace(",", "."));
    switch (fmt) {
      case "money":
        out.push(isFinite(n) ? { text: moneyWords(n), bold: true } : raw);
        break;
      case "date":
        out.push(formatRu(parseISO(raw)) || raw);
        break;
      case "datewords": {
        const dt = parseISO(raw);
        out.push(dt ? `${formatRu(dt)} (${dateWords(dt)})` : raw);
        break;
      }
      case "days":
      case "wdays":
      case "months":
      case "years":
        out.push(isFinite(n) && Number.isInteger(n) ? countWords(n, UNITS[fmt]) : raw);
        break;
      case "num":
        out.push(isFinite(n) && Number.isInteger(n) ? `${n} (${words(n)})` : raw);
        break;
      case "pct":
        out.push(isFinite(n) ? `${decimalWords(n)} ${Number.isInteger(n) ? plural(n, ["процент", "процента", "процентов"]) : "процента"}` : raw);
        break;
      default:
        out.push(raw);
    }
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Условие в начале строки: "?key …" / "!key …". Возвращает текст без условия или null. */
function cond(d: FormData, line: string): string | null {
  const m = line.match(/^([?!])(\w+)\s+/);
  if (!m) return line;
  const ok = m[1] === "?" ? filled(d, m[2]) : !filled(d, m[2]);
  return ok ? line.slice(m[0].length) : null;
}

function allGroups(spec: Spec): FieldGroup[] {
  const groups: FieldGroup[] = [];
  if (spec.court) {
    groups.push({
      title: spec.court.label,
      fields: [
        { key: "court", label: spec.court.label, type: "text", example: spec.court.ex, required: true },
        ...(spec.court.caseNo ? [{ key: "caseNo", label: "Номер дела", type: "text", example: "7599-26-00-2/1452" } as Field] : []),
      ],
    });
  }
  groups.push(partyFields("from", spec.from, "org"));
  if (spec.to) groups.push(partyFields("to", spec.to, "org2"));
  groups.push(...spec.groups);
  const meta: FieldGroup = { ...META, fields: [...META.fields] };
  if (spec.attachments !== undefined) meta.fields.push({ key: "attachments", label: "Приложения (по одному на строку)", type: "textarea", example: spec.attachments });
  if (spec.delivery) meta.fields.push({ key: "delivery", label: "Способ направления", type: "text", example: "заказным письмом с уведомлением о вручении", hint: "Уведомление действует, когда получение можно доказать" });
  groups.push(meta);
  return groups;
}

function partyLines(d: FormData, p: "from" | "to", party: Party, spec: Spec, withRole?: string): Run[][] {
  const lines: Run[][] = [];
  const name = runs(spec, d, `{${p}Name}`);
  lines.push(withRole ? [{ text: `${withRole}: `, bold: true }, ...name] : name);
  const idLabel = party.kind === "person" ? "ИИН" : party.kind === "org" ? "БИН" : "ИИН/БИН";
  if (!party.noId && (p === "from" || filled(d, `${p}Id`))) lines.push([`${idLabel} `, ...runs(spec, d, `{${p}Id}`)]);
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
    const lines: Run[][] = [["В ", ...runs(spec, d, "{court}")], [""]];
    lines.push(...partyLines(d, "from", spec.from, spec, c.fromRole ?? spec.from.role));
    if (spec.to) {
      lines.push([""]);
      lines.push(...partyLines(d, "to", spec.to, spec, c.toRole ?? spec.to.role));
    }
    if (c.caseNo && filled(d, "caseNo")) lines.push([""], ["Дело № ", ...runs(spec, d, "{caseNo}")]);
    if (c.price && filled(d, "price")) lines.push([""], ["Цена иска: ", ...runs(spec, d, "{price:money}")]);
    return [{ kind: "address", lines }];
  }
  return [];
}

function bodyBlocks(spec: Spec, d: FormData): Block[] {
  const out: Block[] = [];
  for (const raw of spec.body) {
    const line = cond(d, raw);
    if (line === null) continue;
    const list = line.match(/^\{(\w+):list\}$/);
    if (list) {
      const items = (d[list[1]] ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
      out.push(items.length ? { kind: "list", ordered: true, items: items.map((x) => [x]) } : { kind: "p", runs: [{ blank: labelOf(spec, list[1]) }] });
      continue;
    }
    if (line.startsWith("# ")) out.push({ kind: "p", runs: [{ text: line.slice(2), bold: true }], align: "left" });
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

function tail(spec: Spec, d: FormData): Block[] {
  const out: Block[] = [];
  const att = (d.attachments ?? "").split("\n").map((s) => s.replace(/^\s*[-–—•\d.)]+\s*/, "").trim()).filter(Boolean);
  if (att.length) {
    out.push({ kind: "p", runs: [{ text: "Приложения:", bold: true }], align: "left" });
    out.push({ kind: "list", ordered: true, items: att.map((a) => [a]) });
  }
  if (spec.delivery && filled(d, "delivery")) out.push({ kind: "p", runs: ["Направлено ", ...runs(spec, d, "{delivery}"), "."], align: "left" });
  const date = parseISO(d.date) ?? new Date();
  if (spec.twoSides && spec.to) {
    out.push({ kind: "p", runs: [{ text: "Подписи сторон", bold: true }], align: "left" });
    out.push({ kind: "sign", left: [...runs(spec, d, "{fromName}"), ...(filled(d, "signer") ? [", ", ...runs(spec, d, "{signer}")] : [])], right: "______________" });
    out.push({ kind: "sign", left: [...runs(spec, d, "{toName}"), ...(filled(d, "toSigner") ? [", ", ...runs(spec, d, "{toSigner}")] : [])], right: "______________" });
  } else {
    const who = spec.from.kind === "person" || !filled(d, "signer") ? runs(spec, d, "{fromName}") : runs(spec, d, "{signer}");
    out.push({ kind: "sign", left: who, right: "______________" });
  }
  if (spec.form !== "act") out.push({ kind: "p", runs: ["г. ", ...runs(spec, d, "{city}"), ", ", formatRu(date)], align: "left" });
  return out;
}

export function fromSpec(spec: Spec): Template {
  const doc = getDoc(spec.doc);
  if (!doc) throw new Error(`Нет документа ${spec.doc} в каталоге`);
  const groups = allGroups(spec);
  return {
    id: spec.doc,
    title: spec.title ?? doc.title,
    category: doc.cat,
    description: spec.description ?? doc.req,
    groups,
    calc: spec.calc,
    validate: (d) => {
      const w: Warning[] = [];
      const missing = groups.flatMap((g) => g.fields).filter((f) => f.required && !filled(d, f.key)).length;
      if (missing) w.push({ level: "warning", text: `Не заполнено обязательных полей: ${missing}. Они подсвечены в документе.` });
      for (const g of groups)
        for (const f of g.fields)
          if ((f.type === "iin" || f.type === "bin") && filled(d, f.key)) {
            const e = checkIinBin(d[f.key], f.label);
            if (e) w.push({ level: "error", text: `${g.title}: ${e}` });
          }
      // Правило оформления: суммы в свободном тексте тоже с расшифровкой прописью.
      const bare = groups.flatMap((g) => g.fields).filter((f) => (f.type === "text" || f.type === "textarea") && /\d[\d\s]*\d\s*теңге(?!\s*\d)/.test(d[f.key] ?? "") && !/\d\s*\(/.test(d[f.key] ?? ""));
      if (bare.length) w.push({ level: "warning", text: `Суммы в полях «${bare.map((f) => f.label).join("», «")}» без расшифровки прописью. Правило: «167 (сто шестьдесят семь)».` });
      return [...w, ...(spec.check?.(d) ?? [])];
    },
    build: (d) => {
      const date = parseISO(d.date) ?? new Date();
      const blocks: Block[] = [...header(spec, d), { kind: "title", lines: spec.heading }];
      if (spec.form === "act") blocks.push({ kind: "p", runs: ["г. ", ...runs(spec, d, "{city}"), `, ${formatRu(date)}${spec.dateInWords ? ` (${dateWords(date)})` : ""}`], align: "left" });
      return [...blocks, ...bodyBlocks(spec, d), ...tail(spec, d)];
    },
  };
}
