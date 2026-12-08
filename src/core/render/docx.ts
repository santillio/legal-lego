import {
  AlignmentType,
  Document,
  LevelFormat,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import { NORMS, needsQuoteCheck, normLabel, normSummary, type Norm } from "../norms";
import { L } from "../i18n";
import { hasFlags } from "../doc";
import type { DocModel, Run } from "../types";

const FONT = "Times New Roman";
const SIZE = 28; // 14 pt — принятый размер для деловых документов

function runs(doc: DocModel, rs: Run[]): TextRun[] {
  return rs.map((r) => {
    if (typeof r === "string") return new TextRun({ text: r, font: FONT, size: SIZE });
    if ("text" in r) return new TextRun({ text: r.text, bold: r.bold, font: FONT, size: SIZE });
    if ("blank" in r) return new TextRun({ text: `[${r.blank}]`, highlight: "yellow", font: FONT, size: SIZE });
    if ("flag" in r) return new TextRun({ text: ` [${r.flag}]`, highlight: "cyan", italics: true, font: FONT, size: 20 });
    return new TextRun({ text: String(doc.norms.indexOf(r.norm) + 1), superScript: true, font: FONT, size: SIZE });
  });
}

/** Собирает .docx: A4, Times New Roman 14, поля 3/1,5/2/2 см, сноски — списком норм в конце. */
export function buildDocx(doc: DocModel): Document {
  const children: Paragraph[] = [];
  for (const b of doc.blocks) {
    switch (b.kind) {
      case "address":
        for (const line of b.lines)
          children.push(new Paragraph({ children: runs(doc, line), indent: { left: 4800 }, spacing: { after: 0 } }));
        break;
      case "title":
        b.lines.forEach((l, i) =>
          children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: i === 0 ? 360 : 0, after: i === b.lines.length - 1 ? 240 : 0 },
            children: [new TextRun({ text: l, bold: true, font: FONT, size: SIZE })],
          })),
        );
        break;
      case "p":
        children.push(new Paragraph({
          children: runs(doc, b.runs),
          alignment: b.align === "left" ? AlignmentType.LEFT : b.align === "right" ? AlignmentType.RIGHT : AlignmentType.JUSTIFIED,
          indent: b.align === "left" ? undefined : { firstLine: 709 },
          spacing: { after: 120 },
        }));
        break;
      case "list":
        for (const it of b.items)
          children.push(new Paragraph({ children: runs(doc, it), numbering: { reference: b.ordered ? "num" : "bul", level: 0 }, alignment: AlignmentType.JUSTIFIED }));
        break;
      case "sign":
        children.push(new Paragraph({
          spacing: { before: 480 },
          tabStops: [{ type: TabStopType.RIGHT, position: 9355 }],
          children: [...runs(doc, b.left), new TextRun({ text: `\t${b.right}`, font: FONT, size: SIZE })],
        }));
        break;
    }
  }
  if (doc.norms.length) {
    children.push(new Paragraph({ spacing: { before: 480 }, children: [new TextRun({ text: L[doc.lang ?? "ru"].notes, bold: true, font: FONT, size: 22 })] }));
    // Пометки в списке норм — только в черновике: чистовик (без пометок в тексте) идёт без них.
    const draft = hasFlags(doc);
    doc.norms.forEach((id, i) => {
      const n2: Norm = NORMS[id];
      const mark = draft && (n2.status === "unverified" || needsQuoteCheck(n2)) ? (doc.lang === "kk" ? " [тексеру]" : " [проверить]") : "";
      children.push(new Paragraph({ children: [new TextRun({ text: `${i + 1}. ${normLabel(n2, doc.lang)} — ${normSummary(n2, doc.lang)}${mark}`, font: FONT, size: 22 })] }));
    });
  }
  return new Document({
    creator: "legal-lego",
    numbering: {
      config: [
        { reference: "num", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1)", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 709, hanging: 360 } } } }] },
        { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "—", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 709, hanging: 360 } } } }] },
      ],
    },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1701, right: 850 } } }, children }],
  });
}

export async function docxBlob(doc: DocModel): Promise<Blob> {
  return Packer.toBlob(buildDocx(doc));
}

export async function docxBuffer(doc: DocModel): Promise<Buffer> {
  return Packer.toBuffer(buildDocx(doc));
}
