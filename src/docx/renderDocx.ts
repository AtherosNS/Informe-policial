// ─────────────────────────────────────────────────────────────────────────────
// Genera el .docx por código (no rellena una plantilla fija) con el formato de
// Plantilla_Informe_Policial_SIAT.docx: A4, Arial 12, justificado, numeración
// multinivel real de Word (I. / A. / 1. / a. / 1)), encabezado solo en la
// primera página y pie "Página X de Y".
// ─────────────────────────────────────────────────────────────────────────────
import {
  AlignmentType, BorderStyle, Document, Footer, Header, ImageRun, LevelFormat, PageNumber,
  Paragraph, Table, TableCell, TableRow, TextRun, UnderlineType, WidthType, Packer,
} from 'docx';
import { CaseData, ImagenAdjunta, Settings } from '../types';
import { buildReport } from '../report/buildReport';
import { RBlock, RPara, Run, resolveReport, Align } from '../report/model';
import { ESCUDO_DEFAULT } from '../assets/escudoDefault';

const OUTLINE = 'siat-outline';
const BULLETS = 'siat-bullets';
const INDENT = [567, 1021, 1475, 1929, 2383];
const GRAY = '7F7F7F';

const ALIGN: Record<Align, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  both: AlignmentType.JUSTIFIED, left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT,
};

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const textRuns = (runs: Run[], force: { bold?: boolean; underline?: boolean } = {}) =>
  runs.map(r => new TextRun({
    text: r.text,
    bold: force.bold || r.bold || undefined,
    underline: force.underline || r.underline ? { type: UnderlineType.SINGLE } : undefined,
    highlight: r.pending ? 'yellow' : undefined,
  }));

function imageRun(img: ImagenAdjunta, maxW: number, maxH: number) {
  const scale = Math.min(1, maxW / img.width, maxH / img.height);
  return new ImageRun({
    type: img.tipo === 'jpg' ? 'jpg' : 'png',
    data: b64ToBytes(img.base64),
    transformation: { width: Math.round(img.width * scale), height: Math.round(img.height * scale) },
  });
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NO_BORDERS = { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER };
const TABLE_NO_BORDERS = { ...NO_BORDERS, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER };

function paraFrom(b: RPara, opts: { inTable?: boolean } = {}): Paragraph {
  return new Paragraph({
    children: textRuns(b.runs, { bold: b.bold, underline: b.underline }),
    alignment: ALIGN[b.align ?? 'both'],
    indent: opts.inTable || b.depth === undefined ? undefined : { left: INDENT[b.depth] ?? 0 },
    spacing: { before: b.before, after: b.after ?? 80 },
    keepNext: b.keepNext || undefined,
  });
}

function kvTable(b: Extract<RBlock, { k: 'kvtable' }>): Table {
  const isSit = b.variant === 'situacion';
  const cols = isSit ? [3000, 340, 4426] : [1700, 340, 6747];
  const total = cols.reduce((a, x) => a + x, 0);
  const cellOf = (children: Paragraph[], w: number) =>
    new TableCell({ children, width: { size: w, type: WidthType.DXA }, borders: NO_BORDERS, margins: { left: 0, right: 0, top: 0, bottom: 0 } });
  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: cols,
    indent: isSit ? { size: INDENT[1], type: WidthType.DXA } : undefined,
    borders: TABLE_NO_BORDERS,
    rows: b.rows.map(row => new TableRow({
      cantSplit: !isSit || row.cells.length < 6,
      children: [
        cellOf([new Paragraph({
          children: [new TextRun({ text: row.label, bold: !isSit || undefined })],
          numbering: row.numbered ? { reference: OUTLINE, level: 2 } : undefined,
          indent: row.numbered ? { left: 454, hanging: 454 } : undefined,
          alignment: isSit ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
          spacing: { after: 40 },
        })], cols[0]),
        cellOf([new Paragraph({ children: [new TextRun(':')], alignment: AlignmentType.CENTER, spacing: { after: 40 } })], cols[1]),
        cellOf(row.cells.length ? row.cells.map(p => paraFrom(p, { inTable: true })) : [new Paragraph({ children: [] })], cols[2]),
      ],
    })),
  });
}

export function blocksToDocxChildren(blocks: RBlock[]): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  for (const b of blocks) {
    switch (b.k) {
      case 'heading':
        out.push(new Paragraph({
          children: textRuns(b.runs, { bold: true, underline: true }),
          numbering: { reference: OUTLINE, level: b.level },
          alignment: AlignmentType.LEFT,
          keepNext: true,
          spacing: { before: b.level === 0 ? 200 : 120, after: 60 },
        }));
        break;
      case 'item':
        out.push(new Paragraph({
          children: textRuns(b.runs),
          numbering: { reference: OUTLINE, level: b.level },
          alignment: ALIGN[b.align ?? 'both'],
          spacing: { after: 60 },
        }));
        break;
      case 'bullet':
        out.push(new Paragraph({
          children: textRuns(b.runs),
          numbering: { reference: BULLETS, level: b.level },
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 40 },
        }));
        break;
      case 'para':
        out.push(paraFrom(b));
        break;
      case 'kvtable':
        out.push(kvTable(b));
        break;
      case 'rule':
        out.push(new Paragraph({
          children: [],
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } },
          spacing: { before: 60, after: 120 },
        }));
        break;
      case 'spacer':
        out.push(new Paragraph({ children: [], spacing: { after: 0 } }));
        break;
      case 'image':
        out.push(new Paragraph({
          children: [imageRun(b.image, b.maxWidthPx, 620)],
          alignment: AlignmentType.CENTER,
          indent: { left: INDENT[b.depth] ?? 0 },
          spacing: { after: 80 },
        }));
        break;
    }
  }
  return out;
}

const outlineLevels = [
  { level: 0, format: LevelFormat.UPPER_ROMAN, text: '%1.', left: 567, hanging: 567, bold: true },
  { level: 1, format: LevelFormat.UPPER_LETTER, text: '%2.', left: 1021, hanging: 454, bold: true },
  { level: 2, format: LevelFormat.DECIMAL, text: '%3.', left: 1475, hanging: 454, bold: false },
  { level: 3, format: LevelFormat.LOWER_LETTER, text: '%4.', left: 1929, hanging: 454, bold: false },
  { level: 4, format: LevelFormat.DECIMAL, text: '%5)', left: 2383, hanging: 454, bold: false },
];

function header(s: Settings): Header {
  const img = s.escudo ?? { ...ESCUDO_DEFAULT, tipo: 'png' as const, nombre: 'escudo' };
  const line = (t: string) => new Paragraph({
    children: [new TextRun({ text: t, bold: true, size: 14 })],
    alignment: AlignmentType.CENTER,
    spacing: { after: 0, line: 200 },
  });
  const children: Paragraph[] = [];
  if (s.usar_escudo) children.push(new Paragraph({ children: [imageRun(img, 44, 50)], alignment: AlignmentType.CENTER, spacing: { after: 20 } }));
  s.encabezado.filter(t => t.trim()).forEach(t => children.push(line(t)));
  return new Header({
    children: [new Table({
      width: { size: 3200, type: WidthType.DXA },
      columnWidths: [3200],
      borders: TABLE_NO_BORDERS,
      rows: [new TableRow({ children: [new TableCell({ children, width: { size: 3200, type: WidthType.DXA }, borders: NO_BORDERS, margins: { left: 0, right: 0, top: 0, bottom: 0 } })] })],
    }), new Paragraph({ children: [], spacing: { after: 0 } })],
  });
}

const footer = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({ text: 'Página ', color: GRAY, size: 16 }),
      new TextRun({ children: [PageNumber.CURRENT], color: GRAY, size: 16 }),
      new TextRun({ text: ' de ', color: GRAY, size: 16 }),
      new TextRun({ children: [PageNumber.TOTAL_PAGES], color: GRAY, size: 16 }),
    ],
  })],
});

export function resolvedBlocks(c: CaseData, s: Settings, markPending = c.dejar_pendientes_marcados): RBlock[] {
  const hidden = new Set([...c.ocultos, ...c.unidades.flatMap(u => u.ocultos.map(k => `${u.id}:${k}`))]);
  return resolveReport(buildReport(c, s), { markPending, hidden });
}

export function buildDocument(c: CaseData, s: Settings): Document {
  const blocks = resolvedBlocks(c, s);
  return new Document({
    creator: 'Generador de Informe Policial SIAT',
    title: `Informe Policial ${c.n_informe || ''}-${c.anio || ''}`.trim(),
    styles: {
      default: {
        document: {
          run: { font: 'Arial', size: 24, language: { value: 'es-PE', eastAsia: 'es-PE' } },
          paragraph: { spacing: { after: 80, line: 250 } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: OUTLINE,
          levels: outlineLevels.map(l => ({
            level: l.level, format: l.format, text: l.text, alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: l.left, hanging: l.hanging } }, run: { bold: l.bold } },
          })),
        },
        {
          reference: BULLETS,
          levels: [850, 1304, 1758, 2212, 2666].map((left, level) => ({
            level, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left, hanging: 283 } } },
          })),
        },
      ],
    },
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1985, right: 1134, bottom: 1134, left: 1985, header: 709, footer: 567, gutter: 0 },
        },
        titlePage: true,
      },
      headers: { first: header(s), default: new Header({ children: [new Paragraph({ children: [] })] }) },
      footers: { first: footer(), default: footer() },
      children: blocksToDocxChildren(blocks),
    }],
  });
}

export const docxFileName = (c: CaseData) =>
  `Informe_Policial_${(c.n_informe || 'SN').replace(/[^\w-]+/g, '_')}-${c.anio || 'AAAA'}-SIAT.docx`;

export async function generateDocxBlob(c: CaseData, s: Settings): Promise<Blob> {
  return Packer.toBlob(buildDocument(c, s));
}
