// Fechas en formato policial DDMMMAAAA (ej. 08AGO2025). Septiembre = SET.

const MESES_PERU = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SET', 'OCT', 'NOV', 'DIC'];

const MESES_MAP: Record<string, number> = {
  ENE: 1, ENERO: 1, FEB: 2, FEBRERO: 2, MAR: 3, MARZO: 3, ABR: 4, ABRIL: 4,
  MAY: 5, MAYO: 5, JUN: 6, JUNIO: 6, JUL: 7, JULIO: 7, AGO: 8, AGOSTO: 8,
  SET: 9, SEP: 9, SETIEMBRE: 9, SEPTIEMBRE: 9, OCT: 10, OCTUBRE: 10,
  NOV: 11, NOVIEMBRE: 11, DIC: 12, DICIEMBRE: 12,
};

function build(d: number, m: number, y: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  if (y < 100) y += 2000;
  return `${String(d).padStart(2, '0')}${MESES_PERU[m - 1]}${y}`;
}

/** Convierte formatos frecuentes a DDMMMAAAA. Si no reconoce el formato, devuelve el texto tal cual. */
export function formatDateToDDMMMAAAA(input: string): string {
  if (!input) return '';
  const s = input.trim().toUpperCase();

  let m = s.match(/^(\d{1,2})\s*[-./ ]?\s*([A-ZÁÉÍÓÚ]{3,10})\s*[-./ ]?\s*(\d{4})$/);
  if (m) {
    const mes = MESES_MAP[m[2].normalize('NFD').replace(/[̀-ͯ]/g, '')];
    if (mes) return build(+m[1], mes, +m[3]) ?? input.trim();
  }
  m = s.match(/^(\d{1,2})\s+DE\s+([A-Z]+)\s+(?:DE|DEL)\s+(\d{4})$/);
  if (m && MESES_MAP[m[2]]) return build(+m[1], MESES_MAP[m[2]], +m[3]) ?? input.trim();

  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); // ISO
  if (m) return build(+m[3], +m[2], +m[1]) ?? input.trim();

  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/); // DD/MM/AAAA
  if (m) return build(+m[1], +m[2], +m[3]) ?? input.trim();

  return input.trim();
}

export function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const f = formatDateToDDMMMAAAA(dateStr);
  const m = f.match(/^(\d{2})([A-Z]{3})(\d{4})$/);
  if (!m || !MESES_MAP[m[2]]) return null;
  return new Date(+m[3], MESES_MAP[m[2]] - 1, +m[1]);
}

/** Edad cumplida a la fecha de referencia (por defecto, hoy). */
export function calculateAge(birthDateStr: string, referenceDateStr?: string): number | null {
  const b = parseDate(birthDateStr);
  if (!b) return null;
  const ref = referenceDateStr ? parseDate(referenceDateStr) : new Date();
  if (!ref) return null;
  let age = ref.getFullYear() - b.getFullYear();
  const md = ref.getMonth() - b.getMonth();
  if (md < 0 || (md === 0 && ref.getDate() < b.getDate())) age--;
  return age >= 0 && age < 130 ? age : null;
}

/** Normaliza horas a HH:MM (acepta 22:10, 22.10, 2210, 10:15 pm). */
export function formatTimeHHMM(timeStr: string): string {
  if (!timeStr) return '';
  const s = timeStr.trim().toLowerCase();
  const m = s.match(/^(\d{1,2})(?:[:.h]\s?(\d{2})|(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?\s*(?:horas|hrs?\.?)?$/);
  if (!m) return timeStr.trim();
  let h = +m[1];
  const min = m[2] ?? m[3] ?? '00';
  if (m[4]?.startsWith('p') && h < 12) h += 12;
  if (m[4]?.startsWith('a') && h === 12) h = 0;
  if (h > 23 || +min > 59) return timeStr.trim();
  return `${String(h).padStart(2, '0')}:${min}`;
}

/** Fecha + hora → timestamp comparable (null si no se puede interpretar). */
export function toTimestamp(fecha: string, hora?: string): number | null {
  const d = parseDate(fecha);
  if (!d) return null;
  const t = hora ? formatTimeHHMM(hora).match(/^(\d{2}):(\d{2})$/) : null;
  if (t) d.setHours(+t[1], +t[2]);
  return d.getTime();
}
