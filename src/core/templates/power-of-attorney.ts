import { daysBetween, formatRu, parseISO } from "../dates";
import { val } from "../doc";
import { quoteRuns } from "../spec";
import { dateWords, dateWordsKk } from "../numbers";
import { kkTemplate } from "./kk";
import { checkIinBin } from "../validators";
import type { Run, Template, Warning } from "../types";

const POWERS: [string, string, string][] = [
  ["pCourt", "Представлять интересы в судах всех инстанций", "представлять интересы доверителя в судах всех инстанций со всеми правами, предоставленными законом истцу, ответчику и третьему лицу"],
  ["pClaims", "Подписывать и подавать иски, претензии, жалобы", "подписывать и подавать исковые заявления, претензии, жалобы и иные документы"],
  ["pSettle", "Заключать мировые соглашения", "заключать мировые соглашения и соглашения об урегулировании спора в порядке медиации"],
  ["pMoney", "Получать присуждённые деньги и имущество", "получать присуждённые денежные средства и имущество"],
  ["pGov", "Получать документы в госорганах", "получать документы и справки в государственных органах и организациях"],
  ["pRead", "Знакомиться с материалами дела", "знакомиться с материалами дела, делать выписки и снимать копии"],
  ["pMotions", "Заявлять ходатайства и отводы", "заявлять ходатайства и отводы, представлять доказательства, давать объяснения"],
  ["pWaive", "Отказ от иска, признание иска", "полностью или частично отказываться от исковых требований, признавать иск, изменять предмет или основание иска"],
  ["pAppeal", "Обжаловать судебные акты", "обжаловать судебные акты в апелляционном и кассационном порядке"],
  ["pEnforce", "Исполнительное производство", "предъявлять исполнительный документ к взысканию и представлять интересы в исполнительном производстве"],
  ["pTax", "Органы государственных доходов", "представлять интересы в органах государственных доходов, подписывать и подавать налоговую отчётность и заявления"],
  ["pBank", "Банки", "представлять интересы в банках, получать выписки и справки"],
  ["pContracts", "Подписывать договоры", "заключать и подписывать от имени доверителя договоры, акты, накладные и счета-фактуры"],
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
    { title: "Полномочия", fields: POWERS.map(([key, label], i) => ({ key, label, type: "checkbox" as const, example: [2, 3, 7, 11, 12].includes(i) ? "" : "1" })) },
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
      { kind: "p", runs: ["г. ", val(d, "city", "город"), ", ", date ? { text: dateWords(date), field: "date" } : { blank: "дата обязательна", field: "date" }], align: "left" },
      {
        kind: "p",
        runs: [
          val(d, "fromName", "доверитель"), ", БИН/ИИН ", val(d, "fromBin", "БИН"), ", адрес: ", val(d, "fromAddr", "адрес"),
          ", в лице ", val(d, "actingAs", "подписант"), ", настоящей доверенностью уполномочивает представителя ",
          val(d, "repName", "представитель", "acc"), ", ИИН ", val(d, "repIin", "ИИН"), ", удостоверение личности ", val(d, "repId", "документ"),
          { norm: "gk167" }, ":",
        ],
      },
      items.length ? { kind: "list", ordered: true, items } : { kind: "p", runs: [{ blank: "полномочия не выбраны" }] },
      { kind: "p", runs: ["Для выполнения поручения представитель вправе подавать и получать документы, расписываться за доверителя и совершать иные действия, связанные с выполнением поручения."] },
      { kind: "p", runs: [...quoteRuns("gk167"), "."] },
      ...(d.pWaive || d.pSettle || d.pAppeal || d.pEnforce ? [{ kind: "p" as const, runs: [...quoteRuns("gpk61"), "."] }] : []),
      {
        kind: "p",
        runs: [
          "Доверенность выдана без права передоверия и действительна ",
          { text: until ? `до ${formatRu(until)} (${dateWords(until)})` : "в течение 1 (одного) года со дня выдачи", field: "until" },
          { norm: "gk170" }, ".",
        ],
      },
      { kind: "sign", left: ["Подпись доверителя"], right: "______________ М.П." },
      { kind: "p", runs: ["Доверенность физического лица подлежит нотариальному удостоверению", { norm: "notary31" }, "."] },
    ];
  },
};

const POWERS_KK: Record<string, string> = {
  pCourt: "заң талапкерге, жауапкерге және үшінші тұлғаға берген барлық құқықтармен барлық сатыдағы соттарда сенім білдірушінің мүдделерін білдіруге",
  pClaims: "талап арыздарға, талап-арыздарға, шағымдарға және өзге құжаттарға қол қоюға және оларды беруге",
  pSettle: "татуласу келісімдерін және дауды медиация тәртібімен реттеу туралы келісімдерді жасасуға",
  pMoney: "берілуге тиіс ақша қаражатын және мүлікті алуға",
  pGov: "мемлекеттік органдар мен ұйымдардан құжаттар мен анықтамалар алуға",
  pRead: "іс материалдарымен танысуға, үзінді-көшірмелер жасауға және көшірмелер түсіруге",
  pMotions: "өтінішхаттар мен қарсылықтар мәлімдеуге, дәлелдемелер ұсынуға, түсініктемелер беруге",
  pWaive: "талап қою талаптарынан толық немесе ішінара бас тартуға, талапты тануға, талаптың мәнін немесе негізін өзгертуге",
  pAppeal: "сот актілеріне апелляциялық және кассациялық тәртіппен шағымдануға",
  pEnforce: "атқарушылық құжатты өндіріп алуға ұсынуға және атқарушылық іс жүргізуде мүдделерді білдіруге",
  pTax: "мемлекеттік кірістер органдарында мүдделерді білдіруге, салық есептілігі мен өтініштерге қол қоюға және оларды беруге",
  pBank: "банктерде мүдделерді білдіруге, үзінді-көшірмелер мен анықтамалар алуға",
  pContracts: "сенім білдірушінің атынан шарттар, актілер, жүкқұжаттар және шот-фактуралар жасасуға және оларға қол қоюға",
};

export const powerOfAttorneyKk: Template = kkTemplate(powerOfAttorney, "Өкілге сенімхат", (d) => {
  const date = parseISO(d.date);
  const until = parseISO(d.until);
  const items: Run[][] = POWERS.filter(([k]) => d[k]).map(([k], i, arr) => [POWERS_KK[k] + (i === arr.length - 1 ? "." : ";")]);
  return [
    { kind: "title", lines: ["СЕНІМХАТ"] },
    { kind: "p", runs: [val(d, "city", "қала"), " қ., ", date ? { text: dateWordsKk(date), field: "date" } : { blank: "күні міндетті", field: "date" }], align: "left" },
    {
      kind: "p",
      runs: [
        val(d, "fromName", "сенім білдіруші"), ", БСН/ЖСН ", val(d, "fromBin", "БСН"), ", мекенжайы: ", val(d, "fromAddr", "мекенжайы"),
        ", ", val(d, "actingAs", "қол қоюшы"), " атынан, осы сенімхатпен өкілге — ",
        val(d, "repName", "өкіл"), ", ЖСН ", val(d, "repIin", "ЖСН"), ", жеке куәлік ", val(d, "repId", "құжат"),
        { norm: "gk167" }, " — мына өкілеттіктерді береді:",
      ],
    },
    items.length ? { kind: "list", ordered: true, items } : { kind: "p", runs: [{ blank: "өкілеттіктер таңдалмаған" }] },
    { kind: "p", runs: ["Тапсырманы орындау үшін өкіл құжаттарды беруге және алуға, сенім білдіруші үшін қол қоюға және тапсырманы орындауға байланысты өзге әрекеттер жасауға құқылы."] },
    { kind: "p", runs: [...quoteRuns("gk167", true, "kk"), "."] },
    ...(d.pWaive || d.pSettle || d.pAppeal || d.pEnforce ? [{ kind: "p" as const, runs: [...quoteRuns("gpk61", true, "kk"), "."] }] : []),
    {
      kind: "p",
      runs: [
        "Сенімхат сенімді қайта беру құқығынсыз берілді және ",
        { text: until ? `${formatRu(until)} (${dateWordsKk(until)}) дейін` : "берілген күннен бастап 1 (бір) жыл бойы", field: "until" },
        " жарамды", { norm: "gk170" }, ".",
      ],
    },
    { kind: "sign", left: ["Сенім білдірушінің қолы"], right: "______________ М.О." },
    { kind: "p", runs: ["Жеке тұлғаның сенімхаты нотариаттық куәландыруға жатады", { norm: "notary31" }, "."] },
  ];
});
