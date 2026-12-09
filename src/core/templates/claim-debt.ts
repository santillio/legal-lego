import { addDays, daysBetween, formatRu, parseISO } from "../dates";
import { val } from "../doc";
import { quoteRuns } from "../spec";
import { countWords, decimalWords, moneyWords, toNumber } from "../numbers";
import { kkTemplate } from "./kk";
import { checkIinBin } from "../validators";
import type { Block, FormData, Template, Warning } from "../types";

const DAY = ["день", "дня", "дней"] as const;

function claimCalc(d: FormData) {
  const debt = Math.max(0, toNumber(d.debt));
  const rate = Math.max(0, toNumber(d.penalty));
  const due = parseISO(d.due);
  const date = parseISO(d.date) ?? new Date();
  const overdue = due ? Math.max(0, daysBetween(due, date)) : 0;
  const penalty = Math.round(debt * (rate / 100) * overdue * 100) / 100;
  // Срок ответа: от 1 до 3650 дней, иначе дата «оплатить до» не считается.
  const answerDays = Math.min(3650, Math.max(1, Math.floor(toNumber(d.answerDays) || 10)));
  return { debt, rate, due, date, overdue, penalty, total: debt + penalty, answerDays, payBy: addDays(date, answerDays) };
}

export const claimDebt: Template = {
  id: "claim-debt",
  title: "Претензия о взыскании долга",
  category: "Претензии",
  description: "Досудебное требование об оплате задолженности по договору с расчётом неустойки.",
  groups: [
    {
      title: "Отправитель",
      fields: [
        { key: "fromName", label: "Наименование или ФИО", type: "text", example: "ТОО «Алтын Сауда»", required: true },
        { key: "fromBin", label: "БИН / ИИН", type: "bin", example: "210440012348", required: true },
        { key: "fromAddr", label: "Адрес", type: "text", example: "г. Алматы, пр. Абая, 150, оф. 12", required: true },
        { key: "signer", label: "Подписант", type: "text", example: "Директор А. Б. Сапаров", required: true },
      ],
    },
    {
      title: "Должник",
      fields: [
        { key: "toName", label: "Наименование или ФИО", type: "text", example: "ТОО «Нур Строй Сервис»", required: true },
        { key: "toBin", label: "БИН / ИИН", type: "bin", example: "190340098761" },
        { key: "toAddr", label: "Адрес", type: "text", example: "г. Астана, ул. Сыганак, 25", required: true },
      ],
    },
    {
      title: "Долг",
      fields: [
        { key: "contract", label: "Договор №", type: "text", example: "47/2026", required: true },
        { key: "contractDate", label: "Дата договора", type: "date", example: "2026-03-12", required: true },
        { key: "subject", label: "Предмет договора", type: "text", example: "поставка строительных материалов", required: true },
        { key: "debt", label: "Сумма долга, теңге", type: "number", example: "4850000", required: true },
        { key: "due", label: "Срок оплаты по договору", type: "date", example: "2026-10-15", required: true },
        { key: "penalty", label: "Неустойка по договору, % в день", type: "number", example: "0.1", hint: "Оставьте пустым, если договор неустойку не предусматривает" },
        { key: "answerDays", label: "Срок для оплаты, календарных дней", type: "number", example: "10" },
      ],
    },
    {
      title: "Документ",
      fields: [
        { key: "city", label: "Город", type: "text", example: "Алматы" },
        { key: "date", label: "Дата", type: "date" },
      ],
    },
  ],
  calc: (d) => {
    const c = claimCalc(d);
    const m = (n: number) => `${new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ₸`;
    return [
      { label: "Просрочка", value: `${c.overdue} дн.` },
      { label: "Неустойка", value: m(c.penalty) },
      { label: "Итого к оплате", value: m(c.total) },
      { label: "Оплатить до", value: formatRu(c.payBy) },
    ];
  },
  validate: (d) => {
    const w: Warning[] = [];
    const c = claimCalc(d);
    if (!c.debt) w.push({ level: "error", text: "Не указана сумма долга." });
    if (c.due && c.overdue === 0) w.push({ level: "warning", text: "Срок оплаты ещё не наступил: претензия о просрочке преждевременна." });
    if (c.due && c.overdue > 3 * 365) w.push({ level: "warning", text: "С даты просрочки прошло больше 3 лет: проверьте исковую давность." });
    for (const [k, l] of [["fromBin", "БИН отправителя"], ["toBin", "БИН должника"]] as const) {
      const e = checkIinBin(d[k], l);
      if (e) w.push({ level: "error", text: e });
    }
    return w;
  },
  build: (d) => {
    const c = claimCalc(d);
    const blocks: Block[] = [
      {
        kind: "address",
        lines: [
          [val(d, "toName", "должник")],
          ["БИН/ИИН ", val(d, "toBin", "БИН")],
          [val(d, "toAddr", "адрес")],
          [""],
          ["от ", val(d, "fromName", "отправитель", "gen")],
          ["БИН/ИИН ", val(d, "fromBin", "БИН")],
          [val(d, "fromAddr", "адрес")],
        ],
      },
      { kind: "title", lines: ["ПРЕТЕНЗИЯ", "об оплате задолженности"] },
      {
        kind: "p",
        runs: [
          "Между ", val(d, "fromName", "отправитель", "ins"), " и ", val(d, "toName", "должник", "ins"),
          " заключён договор № ", val(d, "contract", "номер"), " от ",
          d.contractDate ? { text: formatRu(parseISO(d.contractDate)), field: "contractDate" } : { blank: "дата договора", field: "contractDate" },
          " (далее — Договор), предметом которого является ", val(d, "subject", "предмет"), ".",
        ],
      },
      {
        kind: "p",
        runs: [
          "Обязательства по Договору с нашей стороны исполнены в полном объёме. Срок оплаты истёк ",
          c.due ? { text: formatRu(c.due), field: "due" } : { blank: "срок оплаты", field: "due" },
          ", однако задолженность в размере ", { text: moneyWords(c.debt), bold: true, field: "debt" },
          " до настоящего времени не погашена. Обязательство должно исполняться надлежащим образом и в установленный срок",
          { norm: "gk272" }, ".",
        ],
      },
    ];
    if (c.penalty > 0)
      blocks.push({
        kind: "p",
        runs: [
          `За ${countWords(c.overdue, DAY)} просрочки по условиям Договора начислена неустойка из расчёта `,
          { text: `${decimalWords(c.rate)} процента`, field: "penalty" }, " в день в размере ",
          { text: moneyWords(c.penalty), bold: true }, { norm: "gk293" }, ".",
        ],
      });
    blocks.push(
      { kind: "p", runs: [...quoteRuns("gk272"), "."] },
      { kind: "p", runs: [...quoteRuns("gk353"), "."] },
      {
        kind: "p",
        runs: [
          "На основании изложенного требуем в срок до ", { text: formatRu(c.payBy), field: "answerDays" }, " перечислить ",
          { text: moneyWords(c.total), bold: true }, " по реквизитам, указанным в Договоре.",
        ],
      },
      {
        kind: "p",
        runs: [
          "В случае неисполнения требования мы будем вынуждены обратиться в суд с иском о взыскании задолженности, неустойки и возмещении судебных расходов",
          { norm: "gk353" }, ". Срок исковой давности не истёк", { norm: "gk178" }, ".",
        ],
      },
      { kind: "sign", left: [val(d, "signer", "подписант")], right: "______________" },
      { kind: "p", runs: ["г. ", val(d, "city", "город"), ", ", { text: formatRu(c.date), field: "date" }], align: "left" },
    );
    return blocks;
  },
};

export const claimDebtKk: Template = kkTemplate(claimDebt, "Борышты өндіріп алу туралы талап-арыз", (d) => {
  const c = claimCalc(d);
  const blocks: Block[] = [
    {
      kind: "address",
      lines: [
        [val(d, "toName", "борышкер")],
        ["БСН/ЖСН ", val(d, "toBin", "БСН")],
        [val(d, "toAddr", "мекенжайы")],
        [""],
        [{ text: "Жіберуші: ", bold: true }, val(d, "fromName", "жіберуші")],
        ["БСН/ЖСН ", val(d, "fromBin", "БСН")],
        [val(d, "fromAddr", "мекенжайы")],
      ],
    },
    { kind: "title", lines: ["ТАЛАП-АРЫЗ", "берешекті төлеу туралы"] },
    {
      kind: "p",
      runs: [
        val(d, "fromName", "жіберуші"), " мен ", val(d, "toName", "борышкер"), " арасында ",
        d.contractDate ? { text: formatRu(parseISO(d.contractDate)), field: "contractDate" } : { blank: "шарттың күні", field: "contractDate" },
        " № ", val(d, "contract", "нөмірі"), " шарт (бұдан әрі — Шарт) жасалды, оның мәні — ", val(d, "subject", "мәні"), ".",
      ],
    },
    {
      kind: "p",
      runs: [
        "Шарт бойынша біздің тарапымыздан міндеттемелер толық көлемде орындалды. Төлеу мерзімі ",
        c.due ? { text: formatRu(c.due), field: "due" } : { blank: "төлеу мерзімі", field: "due" },
        " өтті, алайда ", { text: moneyWords(c.debt, "kk"), bold: true, field: "debt" },
        " мөлшеріндегі берешек осы уақытқа дейін өтелген жоқ. Міндеттеме тиісінше және белгіленген мерзімде орындалуға тиіс",
        { norm: "gk272" }, ".",
      ],
    },
  ];
  if (c.penalty > 0)
    blocks.push({
      kind: "p",
      runs: [
        `Мерзімді ${countWords(c.overdue, "күн", false, "kk")} өткізгені үшін Шарттың талаптары бойынша күніне `,
        { text: `${decimalWords(c.rate, "kk")} пайыз`, field: "penalty" }, " есебінен ",
        { text: moneyWords(c.penalty, "kk"), bold: true }, " мөлшерінде тұрақсыздық айыбы есептелді", { norm: "gk293" }, ".",
      ],
    });
  blocks.push(
    { kind: "p", runs: [...quoteRuns("gk272", true, "kk"), "."] },
    { kind: "p", runs: [...quoteRuns("gk353", true, "kk"), "."] },
    {
      kind: "p",
      runs: [
        "Жоғарыда баяндалғанның негізінде ", { text: formatRu(c.payBy), field: "answerDays" }, " дейінгі мерзімде Шартта көрсетілген деректемелер бойынша ",
        { text: moneyWords(c.total, "kk"), bold: true }, " аударуды талап етеміз.",
      ],
    },
    {
      kind: "p",
      runs: [
        "Талап орындалмаған жағдайда біз берешекті, тұрақсыздық айыбын өндіріп алу және сот шығыстарын өтеу туралы талаппен сотқа жүгінуге мәжбүр боламыз",
        { norm: "gk353" }, ". Талап қою мерзімі өткен жоқ", { norm: "gk178" }, ".",
      ],
    },
    { kind: "sign", left: [val(d, "signer", "қол қоюшы")], right: "______________" },
    { kind: "p", runs: [val(d, "city", "қала"), " қ., ", { text: formatRu(c.date), field: "date" }], align: "left" },
  );
  return blocks;
});
