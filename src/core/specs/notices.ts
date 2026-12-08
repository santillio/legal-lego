/** Раздел 7. Уведомления. */
import type { Spec } from "../spec";

const CONTRACT = { key: "contract", label: "Договор (№, дата, предмет)", type: "text", example: "договор поставки № 47/2026 от 12.03.2026", required: true } as const;
const ORG = { role: "Отправитель", kind: "org" as const };
const PARTNER = { role: "Контрагент", kind: "org" as const };

export const NOTICES: Spec[] = [
  {
    doc: "notices-01",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "об одностороннем отказе от договора"],
    from: { role: "Отправитель", kind: "any" },
    to: { role: "Контрагент", kind: "any" },
    groups: [
      {
        title: "Отказ",
        fields: [
          CONTRACT,
          { key: "grounds", label: "Основание (пункт договора или закона)", type: "textarea", example: "п. 8.3 Договора: право покупателя отказаться от договора при просрочке поставки более 30 (тридцати) календарных дней; поставка просрочена на 45 (сорок пять) календарных дней", required: true },
          { key: "endDate", label: "Дата прекращения договора", type: "date", example: "2026-12-15", required: true },
          { key: "settlement", label: "Расчёты и возврат имущества", type: "textarea", example: "Просим вернуть предоплату 2 000 000 (два миллиона) теңге в течение 10 (десяти) календарных дней со дня прекращения договора", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем об одностороннем отказе от исполнения договора: {contract}.",
      "Основание: {grounds}. Односторонний отказ допускается в случаях, предусмотренных законом или договором[[gk]].",
      "Договор считается прекращённым {endDate:date}.",
      "{settlement}.",
    ],
    delivery: true,
  },
  {
    doc: "notices-02",
    form: "letter",
    heading: ["ПРЕДЛОЖЕНИЕ", "об изменении (расторжении) договора"],
    from: { role: "Отправитель", kind: "any" },
    to: { role: "Контрагент", kind: "any" },
    groups: [
      {
        title: "Предложение",
        fields: [
          CONTRACT,
          { key: "what", label: "Что предлагается", type: "text", example: "расторгнуть договор по соглашению сторон", required: true },
          { key: "why", label: "Причина", type: "textarea", example: "существенное изменение обстоятельств: рост закупочных цен на сталь более чем на 40 (сорок) процентов", required: true },
          { key: "terms", label: "Предлагаемые условия", type: "textarea", example: "стороны прекращают обязательства с 31.12.2026, взаимных претензий не имеют; аванс засчитывается в оплату поставленного товара", required: true },
          { key: "answerDays", label: "Срок для ответа, календарных дней", type: "number", example: "30", required: true },
        ],
      },
    ],
    body: [
      "Предлагаем {what}: {contract}.",
      "Причина: {why}.",
      "Предлагаемые условия: {terms}. Проект соглашения прилагается.",
      "Просим сообщить ответ в срок {answerDays:days}. При отказе или отсутствии ответа в указанный срок мы будем вправе обратиться в суд[[gk]].",
    ],
    attachments: "Проект соглашения",
    delivery: true,
  },
  {
    doc: "notices-03",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "об уступке права требования"],
    from: { role: "Цедент (первоначальный кредитор)", kind: "org" },
    to: { role: "Должник", kind: "org" },
    groups: [
      {
        title: "Уступка",
        fields: [
          { key: "claim", label: "Уступленное требование", type: "text", example: "требование об оплате 4 850 000 (четырёх миллионов восьмисот пятидесяти тысяч) теңге по договору поставки № 47/2026 от 12.03.2026", required: true },
          { key: "assignee", label: "Новый кредитор (наименование, БИН)", type: "text", example: "ТОО «Пример Факторинг», БИН 201240033304", required: true },
          { key: "assignment", label: "Договор уступки (№, дата)", type: "text", example: "№ 5-ц от 01.12.2026", required: true },
          { key: "account", label: "Новые платёжные реквизиты", type: "text", example: "IBAN KZ00 0000 0000 0000 0000 в АО «Банк Пример»", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем, что по договору уступки {assignment} право требования ({claim}) перешло к новому кредитору: {assignee}[[gk]].",
      "С момента получения уведомления исполнение следует производить новому кредитору по реквизитам: {account}. Исполнение первоначальному кредитору после получения уведомления не будет надлежащим.",
    ],
    delivery: true,
  },
  {
    doc: "notices-04",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "о наступлении обстоятельств непреодолимой силы"],
    from: ORG,
    to: PARTNER,
    groups: [
      {
        title: "Форс-мажор",
        fields: [
          CONTRACT,
          { key: "event", label: "Событие и дата", type: "textarea", example: "с 02.12.2026 паводок в Атырауской области, склад отправителя затоплен", required: true },
          { key: "certificate", label: "Подтверждение (сертификат НПП «Атамекен» и т. п.)", type: "text", example: "заявление в региональную палату предпринимателей подано 03.12.2026" },
          { key: "impact", label: "Как влияет на исполнение", type: "textarea", example: "отгрузка партии по спецификации № 3 невозможна до 31.12.2026", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем о наступлении обстоятельств непреодолимой силы, препятствующих исполнению обязательств по договору: {contract}.",
      "Событие: {event}.",
      "?certificate Подтверждающий документ: {certificate}.",
      "Влияние на исполнение: {impact}. Лицо не отвечает за неисполнение обязательства, если оно вызвано непреодолимой силой[[gk]]. О прекращении обстоятельств сообщим дополнительно.",
    ],
    delivery: true,
  },
  {
    doc: "notices-05",
    form: "letter",
    heading: ["ЗАЯВЛЕНИЕ", "о зачёте встречных однородных требований"],
    from: ORG,
    to: PARTNER,
    groups: [
      {
        title: "Зачёт",
        fields: [
          { key: "ourDebt", label: "Наш долг перед вами (основание, сумма, теңге)", type: "text", example: "оплата по договору аренды № 4 от 01.01.2026", required: true },
          { key: "ourSum", label: "Сумма нашего долга, теңге", type: "number", example: "1350000", required: true },
          { key: "yourDebt", label: "Ваш долг перед нами (основание)", type: "text", example: "оплата по договору поставки № 47/2026 от 12.03.2026", required: true },
          { key: "yourSum", label: "Сумма вашего долга, теңге", type: "number", example: "4850000", required: true },
        ],
      },
    ],
    body: [
      "У нас имеется обязательство перед Вами: {ourDebt} на сумму {ourSum:money}.",
      "У Вас имеется встречное однородное обязательство перед нами: {yourDebt} на сумму {yourSum:money}. Срок исполнения обоих обязательств наступил.",
      "Заявляем о зачёте встречных требований на сумму {ourSum:money}[[gk]]. Обязательства прекращаются в зачтённой части с момента получения настоящего заявления.",
    ],
    delivery: true,
  },
  {
    doc: "notices-06",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "о приостановлении исполнения обязательств"],
    from: ORG,
    to: PARTNER,
    groups: [
      {
        title: "Приостановление",
        fields: [
          CONTRACT,
          { key: "grounds", label: "Основание", type: "textarea", example: "покупатель не внёс предоплату по спецификации № 3, предусмотренную п. 4.1 Договора", required: true },
          { key: "since", label: "С какой даты", type: "date", example: "2026-12-10", required: true },
          { key: "resume", label: "Условие возобновления", type: "text", example: "поступление предоплаты на счёт поставщика", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем о приостановлении исполнения наших обязательств по договору: {contract} с {since:date}.",
      "Основание: {grounds}. Сторона вправе приостановить встречное исполнение, если другая сторона не исполняет свою обязанность[[gk]].",
      "Исполнение будет возобновлено после: {resume}.",
    ],
    delivery: true,
  },
  {
    doc: "notices-07",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "по договору аренды"],
    from: { role: "Арендодатель / арендатор", kind: "any" },
    to: { role: "Другая сторона", kind: "any" },
    groups: [
      {
        title: "Аренда",
        fields: [
          { key: "contract", label: "Договор аренды (№, дата, объект)", type: "text", example: "договор аренды № 4 от 01.01.2026, нежилое помещение 85 м², г. Алматы, ул. Жибек Жолы, 64", required: true },
          { key: "what", label: "О чём уведомляете", type: "textarea", example: "договор не будет продлён на новый срок и прекращается 31.12.2026", required: true, hint: "Прекращение, непродление, изменение арендной платы" },
          { key: "newRent", label: "Новая арендная плата, теңге в месяц (если меняется)", type: "number", example: "" },
          { key: "effective", label: "Дата вступления в силу", type: "date", example: "2026-12-31", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем по договору: {contract}.",
      "{what}[[gkS]].",
      "?newRent С {effective:date} размер арендной платы составит {newRent:money} в месяц в соответствии с условиями договора.",
      "!newRent Дата вступления изменений в силу: {effective:date}.",
      "Просим подготовить объект к возврату и согласовать дату подписания акта приёма-передачи.",
    ],
    delivery: true,
  },
  {
    doc: "notices-08",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "о расторжении трудового договора в связи с сокращением"],
    from: { role: "Работодатель", kind: "org" },
    to: { role: "Работник", kind: "person", noId: true, noAddr: true },
    groups: [
      {
        title: "Сокращение",
        fields: [
          { key: "position", label: "Должность работника", type: "text", example: "менеджер по закупкам", required: true },
          { key: "order", label: "Решение о сокращении (№, дата)", type: "text", example: "приказ № 112 от 01.12.2026 об изменении штатного расписания", required: true },
          { key: "endDate", label: "Дата расторжения", type: "date", example: "2027-01-09", required: true },
          { key: "comp", label: "Компенсация", type: "text", example: "компенсация в размере среднемесячной заработной платы и иные выплаты, предусмотренные Трудовым кодексом и трудовым договором", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем, что в связи с сокращением численности (штата) работников на основании {order} трудовой договор с Вами по должности {position} будет расторгнут {endDate:date}[[tk]].",
      "Уведомление вручается не менее чем за 1 (один) месяц до расторжения трудового договора.",
      "При расторжении договора будет выплачена {comp}.",
    ],
    after: ["С уведомлением ознакомлен(а): ______________ «___» __________ 20__ г."],
  },
  {
    doc: "notices-09",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "об изменении условий труда"],
    from: { role: "Работодатель", kind: "org" },
    to: { role: "Работник", kind: "person", noId: true, noAddr: true },
    groups: [
      {
        title: "Изменение",
        fields: [
          { key: "changes", label: "Новые условия", type: "textarea", example: "сменный режим работы 2/2 по 11 (одиннадцать) часов с переводом на суммированный учёт рабочего времени", required: true },
          { key: "reason", label: "Причина", type: "text", example: "переход склада на круглосуточный режим работы", required: true },
          { key: "effective", label: "Дата введения", type: "date", example: "2027-01-01", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем, что в связи с {reason} с {effective:date} изменяются условия труда: {changes}[[tk]].",
      "Уведомление вручается не менее чем за 15 (пятнадцать) календарных дней до введения изменений. При несогласии работать в новых условиях трудовой договор может быть расторгнут по основаниям, предусмотренным Трудовым кодексом Республики Казахстан.",
    ],
    after: ["С уведомлением ознакомлен(а): ______________ «___» __________ 20__ г."],
  },
  {
    doc: "notices-10",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "о расторжении трудового договора по инициативе работника"],
    from: { role: "Работник", kind: "person", noId: true, noAddr: true },
    to: { role: "Работодатель", kind: "org", head: true, noId: true, noAddr: true, ex: { name: "ТОО «Алтын Сауда»", head: "Директору Сапарову А. Б." } },
    groups: [
      {
        title: "Увольнение",
        fields: [
          { key: "position", label: "Должность", type: "text", example: "менеджер по продажам", required: true },
          { key: "endDate", label: "Последний рабочий день", type: "date", example: "2027-01-08", required: true },
        ],
      },
    ],
    body: [
      "Я, {fromName}, {position}, уведомляю о расторжении трудового договора по моей инициативе[[tk]].",
      "Прошу считать последним рабочим днём {endDate:date}. Уведомление подаётся не позднее чем за 1 (один) месяц, если трудовым договором не установлен иной срок.",
    ],
  },
  {
    doc: "notices-11",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "о созыве общего собрания участников"],
    from: { role: "Товарищество", kind: "org" },
    to: { role: "Участник", kind: "any" },
    groups: [
      {
        title: "Собрание",
        fields: [
          { key: "meetDate", label: "Дата собрания", type: "date", example: "2027-01-20", required: true },
          { key: "time", label: "Время", type: "text", example: "11:00", required: true },
          { key: "place", label: "Место", type: "text", example: "г. Алматы, пр. Абая, 150, оф. 12, переговорная", required: true },
          { key: "agenda", label: "Повестка дня", type: "textarea", example: "1) утверждение годовой финансовой отчётности за 2026 год; 2) распределение чистого дохода; 3) избрание директора", required: true },
          { key: "materials", label: "Где ознакомиться с материалами", type: "text", example: "в офисе товарищества с 09:00 до 18:00 или по запросу на e-mail office@altynsauda.kz", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем о созыве очередного общего собрания участников товарищества[[too]].",
      "Дата и время: {meetDate:date}, {time}. Место проведения: {place}.",
      "Повестка дня: {agenda}.",
      "С материалами по вопросам повестки можно ознакомиться {materials}.",
    ],
    delivery: true,
  },
  {
    doc: "notices-12",
    form: "letter",
    heading: ["ИЗВЕЩЕНИЕ", "о намерении продать долю (преимущественное право покупки)"],
    from: { role: "Участник, продающий долю", kind: "any" },
    to: { role: "Участник / товарищество", kind: "any" },
    groups: [
      {
        title: "Доля",
        fields: [
          { key: "company", label: "Товарищество", type: "text", example: "ТОО «Нур Строй Сервис», БИН 190340098761", required: true },
          { key: "share", label: "Размер доли", type: "text", example: "30 (тридцать) процентов уставного капитала", required: true },
          { key: "price", label: "Цена, теңге", type: "number", example: "15000000", required: true },
          { key: "terms", label: "Иные условия", type: "text", example: "оплата в течение 30 (тридцати) календарных дней после подписания договора", required: true },
          { key: "buyer", label: "Предполагаемый покупатель", type: "text", example: "Ахметов Ерлан Серикович" },
        ],
      },
    ],
    body: [
      "Извещаю о намерении продать долю в уставном капитале {company} в размере {share} по цене {price:money} на условиях: {terms}.",
      "?buyer Предполагаемый покупатель: {buyer}.",
      "Участники товарищества имеют преимущественное право покупки доли по цене предложения третьему лицу[[too]], [[gk]]. Прошу сообщить о намерении воспользоваться этим правом в срок, установленный уставом, а если он не установлен — в течение 30 (тридцати) дней со дня получения извещения.",
    ],
    delivery: true,
  },
  {
    doc: "notices-13",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "кредиторам о ликвидации (реорганизации, уменьшении уставного капитала)"],
    from: { role: "Юридическое лицо", kind: "org" },
    to: { role: "Кредитор", kind: "any" },
    groups: [
      {
        title: "Решение",
        fields: [
          { key: "event", label: "Что происходит", type: "text", example: "ликвидация товарищества", required: true, hint: "Ликвидация, реорганизация (форма) или уменьшение уставного капитала" },
          { key: "decision", label: "Решение (орган, №, дата)", type: "text", example: "решение общего собрания участников № 4 от 01.09.2026", required: true },
          { key: "claimsTo", label: "Куда заявлять требования", type: "text", example: "ликвидационной комиссии по адресу: г. Алматы, пр. Абая, 150, оф. 12", required: true },
          { key: "months", label: "Срок для требований, месяцев", type: "number", example: "2", required: true },
        ],
      },
    ],
    body: [
      "Уведомляем о том, что на основании {decision} принято решение: {event}[[gk]], [[too]].",
      "Требования кредиторов принимаются {claimsTo} в течение {months:months} со дня публикации объявления.",
    ],
    delivery: true,
  },
  {
    doc: "notices-14",
    form: "letter",
    heading: ["УВЕДОМЛЕНИЕ", "о начале (прекращении) деятельности"],
    from: { role: "Субъект", kind: "any", contacts: true },
    to: { role: "Государственный орган", kind: "org", noId: true, head: true, ex: { name: "Управление предпринимательства г. Алматы", addr: "г. Алматы", head: "Через портал elicense.kz" } },
    groups: [
      {
        title: "Деятельность",
        fields: [
          { key: "action", label: "Начало или прекращение", type: "text", example: "о начале", required: true },
          { key: "activity", label: "Вид деятельности", type: "text", example: "деятельность по оказанию услуг общественного питания", required: true },
          { key: "address", label: "Адрес объекта", type: "text", example: "г. Алматы, ул. Сейфуллина, 500", required: true },
          { key: "startDate", label: "Дата", type: "date", example: "2027-01-10", required: true },
        ],
      },
    ],
    body: [
      "Уведомляю {action} деятельности: {activity}, по адресу: {address}, с {startDate:date}[[permits]].",
      "Подтверждаю соответствие требованиям, установленным для осуществления указанной деятельности. Уведомление направляется в электронной форме с ЭЦП[[digital]].",
    ],
  },
];
