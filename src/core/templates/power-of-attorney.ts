import { daysBetween, formatRu, parseISO } from "../dates";
import { val } from "../doc";
import { dateWords } from "../numbers";
import { checkIinBin } from "../validators";
import type { Run, Template, Warning } from "../types";

const POWERS: [string, string, string][] = [
  ["pCourt", "Представлять интересы в судах всех инстанций", "представлять интересы доверителя в судах всех инстанций со всеми правами, предоставленными законом истцу, ответчику и третьему лицу"],
  ["pClaims", "Подписывать и подавать иски, претензии, жалобы", "подписывать и подавать исковые заявления, претензии, жалобы и иные документы"],
  ["pSettle", "Заключать мировые соглашения", "заключать мировые соглашения и соглашения об урегулировании спора в порядке медиации"],
  ["pMoney", "Получать присуждённые деньги и имущество", "получать присуждённые денежные средства и имущество"],
  ["pGov", "Получать документы в госорганах", "получать документы и справки в государственных органах и организациях"],
];

export const powerOfAttorney: Template = {
  id: "power-of-attorney",
  title: "Доверенность на представителя",
  category: "Доверенности",
  description: "Доверенность юрлица на представление интересов с контролем даты и срока.",
  groups: [
    {
      title: "Доверитель",
      fields: [
        { key: "fromName", label: "Наименование или ФИО", type: "text", example: "ТОО «Алтын Сауда»", required: true },
        { key: "fromBin", label: "БИН / ИИН", type: "bin", example: "210440012348", required: true },
        { key: "fromAddr", label: "Адрес", type: "text", example: "г. Алматы, пр. Абая, 150, оф. 12", required: true },
        { key: "actingAs", label: "В лице", type: "text", example: "директора Сапарова Армана Болатовича, действующего на основании устава", required: true },
      ],
    },
    {
      title: "Представитель",
      fields: [
        { key: "repName", label: "ФИО", type: "text", example: "Жумабеков Ерлан Серикович", required: true },
        { key: "repIin", label: "ИИН", type: "iin", example: "910506300457", required: true },
        { key: "repId", label: "Удостоверение личности", type: "text", example: "№ 045612378, выдано МВД РК 12.05.2021" },
      ],
    },
    { title: "Полномочия", fields: POWERS.map(([key, label], i) => ({ key, label, type: "checkbox" as const, example: i === 2 || i === 3 ? "" : "1" })) },
    {
      title: "Срок",
      fields: [
        { key: "city", label: "Город", type: "text", example: "Алматы" },
        { key: "date", label: "Дата выдачи", type: "date", required: true },
        { key: "until", label: "Действует до", type: "date", example: "2027-12-31", hint: "Не более 3 лет; без срока — 1 год" },
      ],
    },
  ],
  calc: (d) => {
    const n = POWERS.filter(([k]) => d[k]).length;
    return [
      { label: "Выдана", value: formatRu(parseISO(d.date)) || "—" },
      { label: "Действует до", value: formatRu(parseISO(d.until)) || "1 год" },
      { label: "Полномочий", value: String(n) },
    ];
  },
  validate: (d) => {
    const w: Warning[] = [];
    const date = parseISO(d.date);
    const until = parseISO(d.until);
    if (!date) w.push({ level: "error", text: "Без даты совершения доверенность ничтожна." });
    if (date && until && until <= date) w.push({ level: "error", text: "Дата окончания раньше даты выдачи." });
    if (date && until && daysBetween(date, until) > 3 * 365 + 1) w.push({ level: "warning", text: "Срок больше 3 лет: доверенность будет действовать только 3 года." });
    if (!POWERS.some(([k]) => d[k])) w.push({ level: "error", text: "Не выбрано ни одного полномочия." });
    for (const [k, l] of [["fromBin", "БИН доверителя"], ["repIin", "ИИН представителя"]] as const) {
      const e = checkIinBin(d[k], l);
      if (e) w.push({ level: "error", text: e });
    }
    return w;
  },
  build: (d) => {
    const date = parseISO(d.date);
    const until = parseISO(d.until);
    const items: Run[][] = POWERS.filter(([k]) => d[k]).map(([, , text], i, arr) => [text + (i === arr.length - 1 ? "." : ";")]);
    return [
      { kind: "title", lines: ["ДОВЕРЕННОСТЬ"] },
      { kind: "p", runs: ["г. ", val(d, "city", "город"), ", ", date ? dateWords(date) : { blank: "дата обязательна" }], align: "left" },
      {
        kind: "p",
        runs: [
          val(d, "fromName", "доверитель"), ", БИН/ИИН ", val(d, "fromBin", "БИН"), ", адрес: ", val(d, "fromAddr", "адрес"),
          ", в лице ", val(d, "actingAs", "подписант"), ", настоящей доверенностью уполномочивает представителя — ",
          val(d, "repName", "представитель"), ", ИИН ", val(d, "repIin", "ИИН"), ", удостоверение личности ", val(d, "repId", "документ"),
          { norm: "gk167" }, ":",
        ],
      },
      items.length ? { kind: "list", ordered: true, items } : { kind: "p", runs: [{ blank: "полномочия не выбраны" }] },
      {
        kind: "p",
        runs: [
          "Доверенность выдана без права передоверия и действительна ",
          until ? `до ${formatRu(until)} (${dateWords(until)})` : "в течение 1 (одного) года со дня выдачи",
          { norm: "gk170" }, ".",
        ],
      },
      { kind: "sign", left: ["Подпись доверителя"], right: "______________ М.П." },
      { kind: "p", runs: ["Доверенность физического лица подлежит нотариальному удостоверению", { norm: "notary31" }, "."] },
    ];
  },
};
