import type { NormId } from "./norms";

/** Модель документа, независимая от формата вывода (HTML, DOCX). */
export type Run =
  | string
  /**
   * field — ключ поля анкеты: значение можно править прямо в документе.
   * occ — место в документе («fromName#2»), проставляет compose; own — текст этого места отличается от анкеты:
   * «case» — просклонено автоматически, «here» — исправлено вручную только здесь.
   */
  | { text: string; bold?: boolean; field?: string; occ?: string; own?: "case" | "here" }
  | { blank: string; field?: string } // незаполненное поле
  | { norm: NormId } // сноска на норму
  | { flag: string }; // служебная пометка («проверить»), убирается перед выгрузкой

export type Block =
  | { kind: "address"; lines: Run[][] }
  | { kind: "title"; lines: string[] }
  | { kind: "p"; runs: Run[]; align?: "left" | "justify" | "right" }
  | { kind: "list"; ordered?: boolean; items: Run[][] }
  | { kind: "sign"; left: Run[]; right: string };

export interface DocModel {
  lang?: "ru" | "kk";
  blocks: Block[];
  /** Нормы в порядке первой сноски; номер сноски = индекс + 1. */
  norms: NormId[];
}

export type FieldType = "text" | "textarea" | "number" | "date" | "checkbox" | "bin" | "iin" | "select";

export interface Field {
  key: string;
  label: string;
  type: FieldType;
  example?: string;
  required?: boolean;
  hint?: string;
  /** Подсказка в пустом поле: что туда вписать. */
  placeholder?: string;
  /** Варианты для type: "select". */
  options?: { value: string; label: string }[];
  /** Поле нужно только при выбранном виде документа: "kind:leave|transfer". */
  when?: string;
  /** Что показать в документе, пока поле пустое (по умолчанию — подпись поля). */
  blank?: string;
}

export interface FieldGroup {
  title: string;
  fields: Field[];
}

export type FormData = Record<string, string>;

export interface Warning {
  level: "error" | "warning";
  text: string;
}

export interface CalcItem {
  label: string;
  value: string;
}

export interface Template {
  id: string;
  title: string;
  category: string;
  description: string;
  /** Язык текста документа. */
  lang?: "ru" | "kk";
  groups: FieldGroup[];
  /** Анкета для выбранного вида документа (если подписи зависят от вида). */
  groupsFor?: (d: FormData) => FieldGroup[];
  /** Сводные расчёты для панели (в документ не попадают). */
  calc?: (d: FormData) => CalcItem[];
  validate: (d: FormData) => Warning[];
  build: (d: FormData) => Block[];
}
