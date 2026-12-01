// Formateador de dosaje etílico:
//   "0.00 g/l" → "0.00 g/l (cero gramos con cero centigramos de alcohol por litro de sangre)"

const UNIDADES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
  'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve'];
const VEINTIS = ['veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco',
  'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];

/** 0–99 en letras. `apocope`: "uno" → "un" delante de sustantivo masculino (veintiún, treinta y un). */
export function numeroEnLetras(n: number, apocope = false): string {
  let w: string;
  if (n < 20) w = UNIDADES[n];
  else if (n < 30) w = VEINTIS[n - 20];
  else {
    const d = Math.floor(n / 10);
    const u = n % 10;
    w = u === 0 ? DECENAS[d] : `${DECENAS[d]} y ${UNIDADES[u]}`;
  }
  if (apocope) w = w.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
  return w;
}

const plural = (n: number, sing: string, pl: string) => `${numeroEnLetras(n, true)} ${n === 1 ? sing : pl}`;

/** Devuelve el resultado con su lectura en letras. Si no hay número, devuelve el texto sin cambios. */
export function formatDosageToWords(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (/\(.*gramos?.*\)/i.test(trimmed)) return trimmed; // ya formateado
  const m = trimmed.match(/(\d{1,2})(?:[.,](\d{1,2}))?/);
  if (!m) return trimmed;
  const g = +m[1];
  const cgStr = (m[2] ?? '0').padEnd(2, '0');
  const cg = +cgStr;
  return `${g}.${cgStr} g/l (${plural(g, 'gramo', 'gramos')} con ${plural(cg, 'centigramo', 'centigramos')} de alcohol por litro de sangre)`;
}
