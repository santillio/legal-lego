import { addWorkingDays, formatRu, parseISO } from "../dates";
import { val } from "../doc";
import { quoteRuns } from "../spec";
import { countWords } from "../numbers";
import { kkTemplate } from "./kk";
import { checkIinBin } from "../validators";
import type { Template, Warning } from "../types";

const TERM = 15; // АППК, ст. 76
const WORK_DAY = ["рабочий день", "рабочих дня", "рабочих дней"] as const;

export const appealAppk: Template = {
  id: "appeal-appk",
  title: "Заявление в государственный орган",
  category: "Заявления и обращения",
  description: "Обращение физического лица в госорган по АППК с расчётом срока ответа.",
  groups: [
    {
      title: "Заявитель",
      fields: [
        { key: "fromName", label: "ФИО полностью", type: "text", example: "Сейтказина Динара Маратовна", required: true },
        { key: "fromIin", label: "ИИН", type: "iin", example: "880214400120", required: true },
        { key: "fromAddr", label: "Адрес", type: "text", example: "г. Караганда, ул. Ерубаева, 40, кв. 7", required: true },
        { key: "contacts", label: "Телефон, e-mail", type: "text", example: "+7 701 555 0142, d.seitkazina@example.kz" },
      ],
    },
    {
      title: "Адресат",
      fields: [
        { key: "toName", label: "Государственный орган", type: "text", example: "Акимат города Караганды", required: true },
        { key: "toHead", label: "Кому (должность, ФИО)", type: "text", example: "Акиму города" },
      ],
    },
    {
      title: "Суть обращения",
      fields: [
        { key: "facts", label: "Обстоятельства", type: "textarea", example: "С 1 ноября 2026 года во дворе дома № 40 по ул. Ерубаева не работает уличное освещение. Обращения в КСК результата не дали.", required: true },
        { key: "ask", label: "Прошу", type: "textarea", example: "принять меры по восстановлению уличного освещения во дворе дома и сообщить о сроках работ.", required: true },
      ],
    },
    {
      title: "Документ",
      fields: [
        { key: "city", label: "Город", type: "text", example: "Караганда" },
        { key: "date", label: "Дата", type: "date" },
      ],
    },
  ],
  calc: (d) => {
    const date = parseISO(d.date) ?? new Date();
    return [
      { label: "Подача", value: formatRu(date) },
      { label: "Ответ не позднее", value: formatRu(addWorkingDays(date, TERM)) },
      { label: "Основание", value: "АППК, ст. 76" },
    ];
  },
  validate: (d) => {
    const w: Warning[] = [];
    const e = checkIinBin(d.fromIin, "ИИН заявителя");
    if (e) w.push({ level: "error", text: e });
    if (!(d.ask ?? "").trim()) w.push({ level: "warning", text: "Нет просительной части: орган ответит формально." });
    return w;
  },
  build: (d) => {
    const date = parseISO(d.date) ?? new Date();
    return [
      {
        kind: "address",
        lines: [
          [val(d, "toHead", "кому")],
          [val(d, "toName", "государственный орган")],
          [""],
          ["от ", val(d, "fromName", "заявитель")],
          ["ИИН ", val(d, "fromIin", "ИИН")],
          [val(d, "fromAddr", "адрес")],
          [val(d, "contacts", "контакты")],
        ],
      },
      { kind: "title", lines: ["ЗАЯВЛЕНИЕ"] },
      { kind: "p", runs: [val(d, "facts", "обстоятельства")] },
      {
        kind: "p",
        runs: ["В соответствии с Административным процедурно-процессуальным кодексом Республики Казахстан", { norm: "appk63" }, " прошу ", val(d, "ask", "просьба")],
      },
      { kind: "p", runs: [...quoteRuns("appk76"), "."] },
      {
        kind: "p",
        runs: [
          `Прошу рассмотреть заявление в срок ${countWords(TERM, WORK_DAY)}`, { norm: "appk76" },
          " и направить ответ по указанному адресу или на электронную почту. Прошу также указать в ответе порядок его обжалования", { norm: "appk91" }, ".",
        ],
      },
      { kind: "sign", left: [val(d, "fromName", "заявитель")], right: "______________" },
      { kind: "p", runs: ["г. ", val(d, "city", "город"), ", ", { text: formatRu(date), field: "date" }], align: "left" },
    ];
  },
};

export const appealAppkKk: Template = kkTemplate(appealAppk, "Мемлекеттік органға өтініш", (d) => {
  const date = parseISO(d.date) ?? new Date();
  return [
    {
      kind: "address",
      lines: [
        [val(d, "toHead", "кімге")],
        [val(d, "toName", "мемлекеттік орган")],
        [""],
        [{ text: "Өтініш беруші: ", bold: true }, val(d, "fromName", "өтініш беруші")],
        ["ЖСН ", val(d, "fromIin", "ЖСН")],
        [val(d, "fromAddr", "мекенжайы")],
        [val(d, "contacts", "байланыс")],
      ],
    },
    { kind: "title", lines: ["ӨТІНІШ"] },
    { kind: "p", runs: [val(d, "facts", "мән-жайлар")] },
    {
      kind: "p",
      runs: ["Қазақстан Республикасының Әкімшілік рәсімдік-процестік кодексіне", { norm: "appk63" }, " сәйкес мынаны сұраймын: ", val(d, "ask", "өтініш")],
    },
    { kind: "p", runs: [...quoteRuns("appk76", true, "kk"), "."] },
    {
      kind: "p",
      runs: [
        `Өтінішті ${countWords(TERM, "жұмыс күні", false, "kk")} ішінде қарауды`, { norm: "appk76" },
        " және жауапты көрсетілген мекенжайға немесе электрондық поштаға жіберуді сұраймын. Сондай-ақ жауапта оған шағымдану тәртібін көрсетуді сұраймын", { norm: "appk91" }, ".",
      ],
    },
    { kind: "sign", left: [val(d, "fromName", "өтініш беруші")], right: "______________" },
    { kind: "p", runs: [val(d, "city", "қала"), " қ., ", { text: formatRu(date), field: "date" }], align: "left" },
  ];
});
