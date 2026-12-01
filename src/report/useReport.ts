import React from 'react';
import { useActiveCase, useSiatStore } from '../store/useSiatStore';
import { buildReport } from './buildReport';
import { collectFields, FieldInfo, SectionId } from './model';
import { CaseData } from '../types';

export const hiddenSet = (c: CaseData) => new Set([...c.ocultos, ...c.unidades.flatMap(u => u.ocultos.map(k => `${u.id}:${k}`))]);

/** Campos del informe con su estado (memorizado por caso). */
export function useReportFields(): FieldInfo[] {
  const c = useActiveCase();
  const s = useSiatStore(st => st.settings);
  return React.useMemo(() => collectFields(buildReport(c, s), hiddenSet(c)), [c, s]);
}

/** Secciones de la app ↔ secciones del informe. */
export const NAV_TO_REPORT: Record<string, SectionId[]> = {
  acta: ['I'],
  datos: ['ENC', 'II', 'FIRMA'],
  unidades: ['III'],
  versiones: ['IV'],
  analitica: ['V'],
  conclusiones: ['VI'],
  obs_anexos: ['VII', 'VIII'],
};

export type Completeness = 'full' | 'partial' | 'empty';

export function completeness(fields: FieldInfo[], secs: SectionId[]): { state: Completeness; filled: number; total: number } {
  const rel = fields.filter(f => secs.includes(f.section) && !f.optional);
  const filled = rel.filter(f => f.filled).length;
  const total = rel.length;
  return { state: total === 0 || filled === total ? 'full' : filled === 0 ? 'empty' : 'partial', filled, total };
}
