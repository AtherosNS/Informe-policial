// Validaciones: son AVISOS, nunca bloquean la exportación.
import { CaseData } from '../types';
import { calculateAge, parseDate, toTimestamp } from './dateUtils';
import { casePath, utPath } from '../store/paths';

export interface ValidationIssue {
  id: string;
  level: 'warning' | 'info';
  message: string;
  path?: string; // campo relacionado (para "Ir al campo")
}

export const PLACA_RE = /^(?:[A-Z0-9]{3}-[A-Z0-9]{3}|\d{4}-[A-Z0-9]{2}|[A-Z]{2}-\d{4}|SIN PLACA)$/;
const LICENCIA_ALERTA = /no\s+(registra|cuenta|tiene|posee)|sin\s+licencia|vencid|suspendid|cancelad|retenid|inhabilitad|anulad/i;

export function validateCaseData(c: CaseData): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const add = (i: ValidationIssue) => out.push(i);

  c.unidades.forEach(u => {
    const U = `UT-${u.numero}`;
    if ((u.tipo === 'vehiculo' || u.tipo === 'motocicleta_menor') && u.placa && !PLACA_RE.test(u.placa.trim().toUpperCase())) {
      add({ id: `placa-${u.id}`, level: 'warning', message: `${U}: la placa "${u.placa}" no tiene un formato habitual (ej. ABC-123).`, path: utPath(u.id, 'placa') });
    }
    if (u.dni && !/^\d{8}$/.test(u.dni.trim()) && !/sin/i.test(u.dni)) {
      add({ id: `dni-${u.id}`, level: 'warning', message: `${U}: el DNI "${u.dni}" no tiene 8 dígitos.`, path: utPath(u.id, 'dni') });
    }
    const dniActa = c.acta_values[utPath(u.id, 'dni')];
    if (dniActa && u.dni && dniActa !== u.dni) {
      add({ id: `dni-acta-${u.id}`, level: 'warning', message: `${U}: el DNI ingresado (${u.dni}) difiere del que figura en el acta (${dniActa}).`, path: utPath(u.id, 'dni') });
    }
    if (u.fecha_nacimiento) {
      const age = calculateAge(u.fecha_nacimiento, c.fecha_accidente || undefined);
      if (age === null) {
        add({ id: `fn-${u.id}`, level: 'warning', message: `${U}: no se reconoce la fecha de nacimiento "${u.fecha_nacimiento}" (use DDMMMAAAA, ej. 05ENE1990).`, path: utPath(u.id, 'fecha_nacimiento') });
      } else if (u.edad && +u.edad !== age) {
        add({ id: `edad-${u.id}`, level: 'warning', message: `${U}: la edad registrada (${u.edad}) no coincide con la calculada por fecha de nacimiento (${age}).`, path: utPath(u.id, 'edad') });
      }
    }
    if (u.edad && +u.edad < 18) {
      add({ id: `menor-${u.id}`, level: 'info', message: `${U}: persona menor de edad (${u.edad} años). Maneje su información con especial cuidado.`, path: utPath(u.id, 'edad') });
    }
    if (u.tipo !== 'peaton' && u.tipo !== 'otro' && u.licencia && LICENCIA_ALERTA.test(u.licencia)) {
      add({ id: `lic-${u.id}`, level: 'warning', message: `${U}: la consulta de licencia indica "${u.licencia.slice(0, 60)}". Considérelo al registrar las infracciones.`, path: utPath(u.id, 'licencia') });
    }
    if (u.sentido_circulacion_acta && u.sentido_circulacion_definitivo &&
      u.sentido_circulacion_acta.trim().toUpperCase() !== u.sentido_circulacion_definitivo.trim().toUpperCase()) {
      add({ id: `sentido-${u.id}`, level: 'info', message: `${U}: el sentido de circulación del acta ("${u.sentido_circulacion_acta}") difiere del definitivo ("${u.sentido_circulacion_definitivo}"). Sustente el cambio en VII. Observaciones.`, path: casePath('observaciones') });
    }
    if (u.declaracion_fecha && c.fecha_accidente) {
      const d = parseDate(u.declaracion_fecha), a = parseDate(c.fecha_accidente);
      if (d && a && d < a) add({ id: `decl-${u.id}`, level: 'warning', message: `${U}: la fecha de declaración es anterior a la del accidente.`, path: utPath(u.id, 'declaracion_fecha') });
    }
    u.ocupantes.forEach(o => {
      if (o.edad && +o.edad < 18) add({ id: `menor-oc-${o.id}`, level: 'info', message: `${U}: el ocupante ${o.nombres || ''} es menor de edad (${o.edad} años).` });
    });
  });

  const acc = toTimestamp(c.fecha_accidente, c.hora_accidente);
  const com = toTimestamp(c.fecha_comunicacion, c.hora_comunicacion);
  const itv = toTimestamp(c.fecha_intervencion, c.hora_intervencion);
  if (acc !== null && com !== null && com < acc) add({ id: 'com-acc', level: 'warning', message: 'La fecha/hora de comunicación es anterior a la del accidente.', path: casePath('hora_comunicacion') });
  if (acc !== null && itv !== null && itv < acc) add({ id: 'itv-acc', level: 'warning', message: 'La fecha/hora de intervención es anterior a la del accidente.', path: casePath('hora_intervencion') });
  ['fecha_accidente', 'fecha_comunicacion', 'fecha_intervencion', 'fecha_informe'].forEach(k => {
    const v = (c as unknown as Record<string, string>)[k];
    if (v && !parseDate(v)) add({ id: `fmt-${k}`, level: 'warning', message: `No se reconoce la fecha "${v}" (use DDMMMAAAA, ej. 08AGO2025).`, path: casePath(k) });
  });

  // UT mencionada en el análisis pero inexistente
  const textos = [
    c.analisis_danos, c.analisis_lesiones, c.analisis_danos_lesiones, c.analisis_evidencias, c.analisis_via,
    c.conclusion_versiones, c.analisis_derecho_paso, c.otros_analisis, c.dinamica_impacto, c.factor_determinante,
    c.factor_predominante, c.factor_contributivo, c.observaciones, c.zona_impacto,
    ...c.unidades.flatMap(u => [u.analisis_especifico, u.velocidad, u.posicion_final, ...u.infracciones.map(i => i.explicacion)]),
  ].join(' ');
  const mencionadas = new Set([...textos.matchAll(/\bUT\s*-?\s*(\d{1,2})\b/gi)].map(m => +m[1]));
  mencionadas.forEach(n => {
    if (!c.unidades.some(u => u.numero === n)) add({ id: `ut-inexistente-${n}`, level: 'warning', message: `Los textos de análisis mencionan la UT-${n}, pero esa unidad no existe en el caso.` });
  });

  if (c.unidades.length === 0) add({ id: 'sin-ut', level: 'warning', message: 'El caso no tiene unidades de tránsito.' });
  return out;
}

/** ¿El caso involucra menores o fallecidos? (recordatorio de manejo cuidadoso) */
export function sensitiveFlags(c: CaseData) {
  const menor = c.unidades.some(u => (u.edad && +u.edad < 18) || u.ocupantes.some(o => o.edad && +o.edad < 18));
  const fallecido = c.unidades.some(u => u.fallecido) || /fallecid/i.test(c.consecuencia);
  return { menor, fallecido };
}
