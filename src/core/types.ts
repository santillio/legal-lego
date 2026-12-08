import type { NormId } from "./norms";

/** Модель документа, независимая от формата вывода (HTML, DOCX). */
export type Run =
  | string
  | { text: string; bold?: boolean; field?: string } // field — ключ поля анкеты: значение можно править прямо в документе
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

export type FieldType = "text" | "textarea" | "number" | "date" | "checkbox" | "bin" | "iin";

export interface Field {
  key: string;
  label: string;
  type: FieldType;
  example?: string;
  required?: boolean;
  hint?: string;
  /** Подсказка в пустом поле: что туда вписать. */
  placeholder?: string;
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
  /** Сводные расчёты для панели (в документ не попадают). */
  calc?: (d: FormData) => CalcItem[];
  validate: (d: FormData) => Warning[];
  build: (d: FormData) => Block[];
}
