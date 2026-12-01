import { CaseData } from '../types';

// Rutas estables de campo (independientes del orden de las UT):
//   c.<clave>                     → campo del caso (c.efectivo_policial.generales para anidados)
//   u.<utId>.<clave>              → campo de una unidad de tránsito
//   o.<utId>.<ocupanteId>.<clave> → ocupante
//   t.<testigoId>.<clave>         → testigo
//   v.<viaId>.<clave>             → vía medida
//   x.<campoId>                   → valor de un campo personalizado

export const casePath = (key: string) => `c.${key}`;
export const utPath = (utId: string, key: string) => `u.${utId}.${key}`;
export const ocPath = (utId: string, ocId: string, key: string) => `o.${utId}.${ocId}.${key}`;
export const testigoPath = (id: string, key: string) => `t.${id}.${key}`;
export const viaPath = (id: string, key: string) => `v.${id}.${key}`;
export const customPath = (id: string) => `x.${id}`;

export function getByPath(c: CaseData, path: string): unknown {
  const [kind, ...rest] = path.split('.');
  switch (kind) {
    case 'c': {
      let cur: unknown = c;
      for (const k of rest) cur = (cur as Record<string, unknown> | undefined)?.[k];
      return cur;
    }
    case 'u': {
      const ut = c.unidades.find(u => u.id === rest[0]);
      return ut ? (ut as unknown as Record<string, unknown>)[rest[1]] : undefined;
    }
    case 'o': {
      const oc = c.unidades.find(u => u.id === rest[0])?.ocupantes.find(o => o.id === rest[1]);
      return oc ? (oc as unknown as Record<string, unknown>)[rest[2]] : undefined;
    }
    case 't': {
      const t = c.testigos.find(x => x.id === rest[0]);
      return t ? (t as unknown as Record<string, unknown>)[rest[1]] : undefined;
    }
    case 'v': {
      const v = c.vias_medidas.find(x => x.id === rest[0]);
      return v ? (v as unknown as Record<string, unknown>)[rest[1]] : undefined;
    }
    case 'x':
      return c.campos_personalizados.find(f => f.id === rest[0])?.valor;
  }
  return undefined;
}

/** Devuelve una copia del caso con el valor asignado (inmutable). */
export function setByPath(c: CaseData, path: string, value: unknown): CaseData {
  const [kind, ...rest] = path.split('.');
  switch (kind) {
    case 'c': {
      if (rest.length === 1) return { ...c, [rest[0]]: value };
      const [k1, k2] = rest;
      const inner = (c as unknown as Record<string, Record<string, unknown>>)[k1] ?? {};
      return { ...c, [k1]: { ...inner, [k2]: value } };
    }
    case 'u':
      return { ...c, unidades: c.unidades.map(u => (u.id === rest[0] ? { ...u, [rest[1]]: value } : u)) };
    case 'o':
      return {
        ...c,
        unidades: c.unidades.map(u =>
          u.id === rest[0]
            ? { ...u, ocupantes: u.ocupantes.map(o => (o.id === rest[1] ? { ...o, [rest[2]]: value } : o)) }
            : u,
        ),
      };
    case 't':
      return { ...c, testigos: c.testigos.map(t => (t.id === rest[0] ? { ...t, [rest[1]]: value } : t)) };
    case 'v':
      return { ...c, vias_medidas: c.vias_medidas.map(v => (v.id === rest[0] ? { ...v, [rest[1]]: value } : v)) };
    case 'x':
      return {
        ...c,
        campos_personalizados: c.campos_personalizados.map(f => (f.id === rest[0] ? { ...f, valor: String(value ?? '') } : f)),
      };
  }
  return c;
}

/** id de elemento DOM para "Ir al campo". */
export const fieldDomId = (path: string) => `fld-${path.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

/** Sección de la app donde se edita una ruta (para navegar desde Pendientes / Vista previa). */
export function sectionForPath(path: string): string {
  const [kind, ...rest] = path.split('.');
  if (kind === 'u' || kind === 'o') {
    const key = rest[kind === 'u' ? 1 : 2] ?? '';
    if (kind === 'u' && /^declaracion_/.test(key)) return 'versiones';
    if (kind === 'u' && ['posicion_final', 'velocidad', 'analisis_especifico'].includes(key)) return 'analitica';
    if (kind === 'u' && key === 'infracciones') return 'conclusiones';
    return 'unidades';
  }
  if (kind === 't') return 'versiones';
  if (kind === 'v') return 'analitica';
  if (kind === 'x') return 'personalizados';
  const key = rest[0] ?? '';
  if (key === 'acta_transcripcion') return 'acta';
  if (key === 'efectivo_policial') return 'versiones';
  if (['factor_determinante', 'factor_predominante', 'factor_contributivo'].includes(key)) return 'conclusiones';
  if (['observaciones', 'anexos'].includes(key)) return 'obs_anexos';
  if (
    /^(analisis_|via_|evid_|zona_|vias_medidas|instructor_itp|delegacion_itp|participantes_itp|llegada_escena|clima|punto_referencia|croquis_imagen|conclusion_versiones|otros_analisis|dinamica_impacto|textos_fijos)/.test(key)
  ) return 'analitica';
  return 'datos';
}
