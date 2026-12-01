import { CaseData, OriginType, ParsedProposal } from '../types';
import { newOcupante, newUT } from './defaults';
import { casePath, getByPath, ocPath, setByPath, utPath } from './paths';
import { calculateAge } from '../utils/dateUtils';

/** Asigna un valor registrando su origen. Un dato editado a mano deja de ser "Acta". */
export function assign(c: CaseData, path: string, value: unknown, origin: OriginType): CaseData {
  let next = setByPath(c, path, value);
  const isEmpty = value === '' || value === null || value === undefined;
  const origins = { ...next.field_origins };
  if (isEmpty) delete origins[path];
  else origins[path] = origin;
  const snippets = { ...next.field_snippets };
  if (origin !== 'acta') delete snippets[path];
  next = { ...next, field_origins: origins, field_snippets: snippets };

  // Edad calculada desde la fecha de nacimiento (si la edad está vacía o ya era calculada).
  const m = path.match(/^u\.([^.]+)\.fecha_nacimiento$/);
  if (m) {
    const edadPath = utPath(m[1], 'edad');
    const edadActual = String(getByPath(next, edadPath) ?? '');
    const age = calculateAge(String(value ?? ''), next.fecha_accidente || undefined);
    if (age !== null && (!edadActual || next.field_origins[edadPath] === 'calculado')) {
      next = setByPath(next, edadPath, String(age));
      next.field_origins = { ...next.field_origins, [edadPath]: 'calculado' };
    }
  }
  return next;
}

/** Aplica una propuesta del acta al caso. Devuelve el caso o un mensaje de error. */
export function applyProposal(cur: CaseData, p: ParsedProposal): CaseData | string {
  const t = p.target;
  if ('utIndex' in t && !cur.unidades[t.utIndex]) return `Primero cree la UT-${t.utIndex + 1} (o reasigne el dato a otra UT).`;
  let next = cur;
  const mark = (path: string, value: string) => {
    next = assign(next, path, value, 'acta');
    next.field_snippets = { ...next.field_snippets, [path]: { snippet: p.snippet, confidence: p.confidence } };
    next.acta_values = { ...next.acta_values, [path]: value };
  };
  switch (t.scope) {
    case 'caso':
      mark(casePath(t.key), p.value);
      break;
    case 'ut':
      mark(utPath(next.unidades[t.utIndex].id, t.key), p.value);
      break;
    case 'ocupante': {
      const ut = next.unidades[t.utIndex];
      let data: Record<string, string> = {};
      try { data = JSON.parse(p.value); } catch { /* valor inválido */ }
      const oc = newOcupante(data);
      next = setByPath(next, utPath(ut.id, 'ocupantes'), [...ut.ocupantes, oc]);
      const origins = { ...next.field_origins };
      Object.entries(data).forEach(([k, v]) => { if (v) origins[ocPath(ut.id, oc.id, k)] = 'acta'; });
      next = { ...next, field_origins: origins };
      break;
    }
    case 'lista':
      next = { ...next, documentos_recibidos: [...next.documentos_recibidos, p.value] };
      break;
    case 'flag_fallecido':
      next = setByPath(next, utPath(next.unidades[t.utIndex].id, 'fallecido'), true);
      break;
  }
  return { ...next, propuestas: next.propuestas.map(x => (x.id === p.id ? { ...x, status: 'aceptado' as const } : x)) };
}

/** Crea las UT detectadas que falten (solo cuando el usuario lo confirma). */
export function ensureUnits(c: CaseData, tipos: CaseData['unidades'][number]['tipo'][]): CaseData {
  const unidades = [...c.unidades];
  for (let i = unidades.length; i < tipos.length; i++) unidades.push(newUT(i + 1, tipos[i]));
  return { ...c, unidades };
}
