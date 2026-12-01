// ─────────────────────────────────────────────────────────────────────────────
// Representación intermedia del informe.
// buildReport() produce bloques con CAMPOS; resolveReport() decide qué hacer con
// los campos vacíos (marcarlos {{CAMPO}} o quitarlos limpiamente). El mismo
// resultado alimenta el .docx, la vista previa y el panel de pendientes, de modo
// que un dato digitado una vez aparece igual en todos los puntos del informe.
// ─────────────────────────────────────────────────────────────────────────────
import { ImagenAdjunta } from '../types';

export type SectionId = 'ENC' | 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII' | 'VIII' | 'FIRMA';

export const SECTION_LABELS: Record<SectionId, string> = {
  ENC: 'Encabezado, asunto y competencia',
  I: 'I. Transcripción del acta',
  II: 'II. Datos de la intervención',
  III: 'III. De las unidades de tránsito',
  IV: 'IV. Versiones con relación al evento',
  V: 'V. Descripción analítica',
  VI: 'VI. Conclusiones',
  VII: 'VII. Observaciones',
  VIII: 'VIII. Anexos',
  FIRMA: 'Fecha y firma',
};

export interface TextSeg { k: 't'; text: string; bold?: boolean; underline?: boolean }
export interface FieldSeg {
  k: 'f';
  path: string;
  marker: string; // nombre del marcador {{MARKER}}
  label: string; // etiqueta legible para el panel de pendientes
  value: string;
  bold?: boolean;
  underline?: boolean;
  upper?: boolean;
  free?: boolean; // texto libre del investigador (editable en la vista previa)
  optional?: boolean; // no cuenta como pendiente obligatorio
  silent?: boolean; // si está vacío nunca se marca (datos complementarios)
  fallback?: string; // texto genérico si está vacío y no se marcan pendientes
}
/** Grupo opcional: si algún campo interno está vacío y no se marcan pendientes, se quita entero. */
export interface GroupSeg { k: 'g'; segs: Seg[] }
export type Seg = TextSeg | FieldSeg | GroupSeg;

interface BaseBlock {
  section: SectionId;
  hideKey?: string; // clave "no aplica"
  /** Sin marcar pendientes: se quita si TODOS estos campos están vacíos. */
  requiredPaths?: string[];
  /** Párrafo introductorio: se quita si no queda contenido debajo (hasta el siguiente título). */
  intro?: boolean;
}
export type Align = 'both' | 'left' | 'center' | 'right';

export interface HeadingBlock extends BaseBlock { k: 'heading'; level: number; segs: Seg[] }
export interface ItemBlock extends BaseBlock { k: 'item'; level: number; segs: Seg[]; align?: Align }
export interface ParaBlock extends BaseBlock {
  k: 'para'; depth: number; segs: Seg[]; align?: Align; bold?: boolean; underline?: boolean;
  keepNext?: boolean; before?: number; after?: number;
}
export interface BulletBlock extends BaseBlock { k: 'bullet'; level: number; segs: Seg[] }
export interface ImageBlock extends BaseBlock { k: 'image'; depth: number; image: ImagenAdjunta; maxWidthPx: number }
export interface RuleBlock extends BaseBlock { k: 'rule' }
export interface SpacerBlock extends BaseBlock { k: 'spacer' }
export interface KVTableBlock extends BaseBlock {
  k: 'kvtable';
  variant: 'asunto' | 'situacion';
  rows: { label: string; numbered: boolean; cells: ParaBlock[] }[];
}
export type Block = HeadingBlock | ItemBlock | ParaBlock | BulletBlock | ImageBlock | RuleBlock | SpacerBlock | KVTableBlock;

// ─── Resultado resuelto ──────────────────────────────────────────────────────

export interface Run {
  text: string;
  bold?: boolean;
  underline?: boolean;
  pending?: boolean; // {{MARCADOR}} resaltado en amarillo
  path?: string; // campo de origen (para "Ir al campo" / edición en vista previa)
  free?: boolean;
}
type WithRuns<B> = Omit<B, 'segs'> & { runs: Run[] };
export type RHeading = WithRuns<HeadingBlock>;
export type RItem = WithRuns<ItemBlock>;
export type RPara = WithRuns<ParaBlock>;
export type RBullet = WithRuns<BulletBlock>;
export type RKVTable = Omit<KVTableBlock, 'rows'> & { rows: { label: string; numbered: boolean; cells: RPara[] }[] };
export type RBlock = RHeading | RItem | RPara | RBullet | ImageBlock | RuleBlock | SpacerBlock | RKVTable;

export interface ResolveOptions {
  markPending: boolean;
  hidden: Set<string>;
}

const fieldsOf = (segs: Seg[]): FieldSeg[] =>
  segs.flatMap(s => (s.k === 'f' ? [s] : s.k === 'g' ? fieldsOf(s.segs) : []));

function resolveSegs(segs: Seg[], M: boolean): Run[] {
  const out: Run[] = [];
  for (const s of segs) {
    if (s.k === 't') {
      if (s.text) out.push({ text: s.text, bold: s.bold, underline: s.underline });
    } else if (s.k === 'g') {
      const fs = fieldsOf(s.segs);
      const missing = fs.some(f => !f.value.trim() && !(f.fallback && !M));
      if (!M && missing) continue;
      if (M && fs.length && fs.every(f => !f.value.trim() && f.silent)) continue;
      out.push(...resolveSegs(s.segs, M));
    } else {
      const v = s.value.trim();
      if (v) out.push({ text: s.upper ? v.toLocaleUpperCase('es-PE') : v, bold: s.bold, underline: s.underline, path: s.path, free: s.free });
      else if (s.silent) continue;
      else if (!M && s.fallback) out.push({ text: s.fallback, bold: s.bold, underline: s.underline });
      else if (M) out.push({ text: `{{${s.marker}}}`, bold: s.bold, underline: s.underline, pending: true, path: s.path, free: s.free });
    }
  }
  return out;
}

/** Limpieza tipográfica tras quitar datos vacíos (sin marcar pendientes). */
export function cleanupRuns(runs: Run[]): Run[] {
  // Unir corridas contiguas del mismo estilo (sin campo) para limpiar fronteras.
  const merged: Run[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && !last.pending && !r.pending && !!last.bold === !!r.bold && !!last.underline === !!r.underline && !last.path && !r.path) {
      last.text += r.text;
    } else merged.push({ ...r });
  }
  for (let i = 0; i < merged.length; i++) {
    const r = merged[i];
    if (r.path) continue;
    r.text = r.text
      .replace(/\(\s*\)/g, '')
      .replace(/\s+([,.;:)])/g, '$1')
      .replace(/([,;:])\s*(?=[,.;:])/g, '')
      .replace(/ {2,}/g, ' ');
    if (i === 0) {
      r.text = r.text.replace(/^[\s,;:.]+/, '');
      r.text = r.text.charAt(0).toLocaleUpperCase('es-PE') + r.text.slice(1);
    }
  }
  // Puntuación doble entre corridas (ej. valor terminado en "." seguido de ".").
  for (let i = 1; i < merged.length; i++) {
    const prev = merged[i - 1].text;
    const cur = merged[i];
    if (/[.]$/.test(prev) && /^\./.test(cur.text) && !cur.path) cur.text = cur.text.slice(1);
  }
  return merged.filter(r => r.text !== '');
}

const isContent = (b: Block | RBlock) => b.k !== 'heading' && !('intro' in b && b.intro);
const blockHasText = (runs: Run[]) => runs.some(r => r.text.trim());

/** Resuelve campos vacíos, bloques "no aplica" y títulos que quedan sin contenido. */
export function resolveReport(blocks: Block[], opt: ResolveOptions): RBlock[] {
  const M = opt.markPending;
  const out: RBlock[] = [];
  let skipUntilLevel: number | null = null;

  for (const b of blocks) {
    if (skipUntilLevel !== null) {
      if (b.k === 'heading' && b.level <= skipUntilLevel) skipUntilLevel = null;
      else continue;
    }
    if (b.hideKey && opt.hidden.has(b.hideKey)) {
      if (b.k === 'heading') skipUntilLevel = b.level;
      continue;
    }

    if (b.k === 'kvtable') {
      const rows = b.rows
        .map(row => ({
          ...row,
          cells: row.cells.map(cell => resolvePara(cell, M)).filter((x): x is RPara => !!x),
        }))
        .filter(row => row.cells.length > 0);
      out.push({ ...b, rows });
      continue;
    }
    if (b.k === 'image' || b.k === 'rule' || b.k === 'spacer') {
      out.push(b);
      continue;
    }
    const r = resolveText(b, M);
    if (r) out.push(r);
  }

  if (M) return out;

  // Párrafos introductorios sin contenido debajo.
  const noIntro = out.filter((b, i) => {
    if (!('intro' in b && b.intro)) return true;
    for (let j = i + 1; j < out.length; j++) {
      const n = out[j];
      if (n.k === 'heading') return false;
      if (isContent(n)) return true;
    }
    return false;
  });

  // Títulos (nivel ≥ 1) que quedaron vacíos.
  const keep = new Array(noIntro.length).fill(true);
  for (let i = noIntro.length - 1; i >= 0; i--) {
    const b = noIntro[i];
    if (b.k !== 'heading' || b.level === 0) continue;
    let has = false;
    for (let j = i + 1; j < noIntro.length; j++) {
      if (!keep[j]) continue;
      const n = noIntro[j];
      if (n.k === 'heading' && n.level <= b.level) break;
      if (n.section !== b.section) break;
      has = true;
      break;
    }
    if (!has) keep[i] = false;
  }
  return noIntro.filter((_, i) => keep[i]);
}

function resolvePara(b: ParaBlock, M: boolean): RPara | null {
  return resolveText(b, M) as RPara | null;
}

function resolveText(b: HeadingBlock | ItemBlock | ParaBlock | BulletBlock, M: boolean): RBlock | null {
  const fs = fieldsOf(b.segs);
  if (!M) {
    if (b.requiredPaths) {
      const req = fs.filter(f => b.requiredPaths!.includes(f.path));
      if (req.length && req.every(f => !f.value.trim())) return null;
    } else if (b.k !== 'heading' && fs.length && fs.every(f => !f.value.trim() && !f.fallback)) {
      return null;
    }
  }
  let runs = resolveSegs(b.segs, M);
  if (!M) runs = cleanupRuns(runs);
  if (!blockHasText(runs)) return null;
  const { segs: _s, ...rest } = b;
  return { ...rest, runs } as RBlock;
}

// ─── Pendientes / completitud ────────────────────────────────────────────────

export interface FieldInfo {
  path: string;
  marker: string;
  label: string;
  section: SectionId;
  filled: boolean;
  optional: boolean;
}

/** Todos los campos que el informe usa (únicos por ruta), con su estado. */
export function collectFields(blocks: Block[], hidden: Set<string>): FieldInfo[] {
  const map = new Map<string, FieldInfo>();
  let skip: number | null = null;
  const visit = (segs: Seg[], section: SectionId) => {
    for (const f of fieldsOf(segs)) {
      if (f.silent) continue;
      const prev = map.get(f.path);
      if (prev) { prev.filled = prev.filled || !!f.value.trim(); prev.optional = prev.optional && !!f.optional; continue; }
      map.set(f.path, { path: f.path, marker: f.marker, label: f.label, section, filled: !!f.value.trim(), optional: !!f.optional });
    }
  };
  for (const b of blocks) {
    if (skip !== null) {
      if (b.k === 'heading' && b.level <= skip) skip = null;
      else continue;
    }
    if (b.hideKey && hidden.has(b.hideKey)) { if (b.k === 'heading') skip = b.level; continue; }
    if (b.k === 'kvtable') b.rows.forEach(r => r.cells.forEach(c => visit(c.segs, b.section)));
    else if ('segs' in b) visit(b.segs, b.section);
  }
  return [...map.values()];
}

// ─── Numeración multinivel (la misma lógica que aplica Word) ─────────────────

const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function toRoman(n: number): string {
  let s = '';
  for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; }
  return s;
}
const toLetter = (n: number) => {
  let s = '';
  while (n > 0) { n--; s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26); }
  return s;
};

/** Etiqueta de un nivel: I. · A. · 1. · a. · 1) */
export function levelLabel(level: number, n: number): string {
  switch (level) {
    case 0: return `${toRoman(n)}.`;
    case 1: return `${toLetter(n)}.`;
    case 2: return `${n}.`;
    case 3: return `${toLetter(n).toLowerCase()}.`;
    default: return `${n})`;
  }
}

/**
 * Calcula la etiqueta de cada título/ítem numerado. Un nivel superior reinicia
 * los inferiores. Devuelve un mapa índice-de-bloque → etiqueta (las filas
 * numeradas de la tabla de Situación se devuelven como "índice:fila").
 */
export function computeNumbering(blocks: RBlock[]): Map<string, string> {
  const counters = [0, 0, 0, 0, 0];
  const labels = new Map<string, string>();
  const bump = (level: number) => {
    counters[level]++;
    for (let l = level + 1; l < counters.length; l++) counters[l] = 0;
    return levelLabel(level, counters[level]);
  };
  blocks.forEach((b, i) => {
    if (b.k === 'heading' || b.k === 'item') labels.set(String(i), bump(b.level));
    else if (b.k === 'kvtable') b.rows.forEach((r, j) => { if (r.numbered) labels.set(`${i}:${j}`, bump(2)); });
  });
  return labels;
}

export const runsText = (runs: Run[]) => runs.map(r => r.text).join('');
