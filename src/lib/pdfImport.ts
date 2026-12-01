import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { createWorker } from 'tesseract.js';
import type { UnidadTransito } from '../types';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfProposal = { path: string; label: string; value: string };
type Progress = (message: string) => void;

export function pickPdf(): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'application/pdf,.pdf';
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

async function extractText(file: File, progress: Progress): Promise<string> {
  if (window.location.protocol === 'file:') throw new Error('La importación PDF requiere ejecutar npm start; en la versión portable complete los campos manualmente.');
  if (file.size > 25 * 1024 * 1024) throw new Error('El PDF supera el límite de 25 MB.');
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await getDocument({ data }).promise;
  if (pdf.numPages > 25) { await pdf.destroy(); throw new Error('El PDF supera el límite de 25 páginas.'); }
  const pages: { page: Awaited<ReturnType<typeof pdf.getPage>>; text: string }[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    progress(`Leyendo página ${n} de ${pdf.numPages}…`);
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    const text = content.items.map(item => 'str' in item ? item.str : '').join('\n').trim();
    pages.push({ page, text });
  }
  const selectable = pages.map(p => p.text).join('\n').trim();
  if (selectable.length >= 40) { await pdf.destroy(); return selectable; }

  progress('PDF escaneado: iniciando OCR local…');
  const base = new URL('./tesseract/', window.location.href).toString();
  const worker = await createWorker('spa', 1, {
    workerPath: `${base}worker.min.js`, corePath: base, langPath: base,
    gzip: false, cacheMethod: 'none', workerBlobURL: false,
    logger: event => { if (event.status === 'recognizing text') progress(`OCR local: ${Math.round(event.progress * 100)}%`); },
  });
  try {
    const results: string[] = [];
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i].page;
      const viewport = page.getViewport({ scale: 2.2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No se pudo preparar la página para OCR.');
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      progress(`Reconociendo página ${i + 1} de ${pages.length}…`);
      const result = await worker.recognize(canvas);
      results.push(result.data.text);
      canvas.width = 0; canvas.height = 0;
    }
    await pdf.destroy();
    return results.join('\n').trim();
  } finally { await worker.terminate(); await pdf.destroy(); }
}

function linesOf(text: string) {
  return text.replace(/\r/g, '\n').replace(/\u00a0/g, ' ').split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function isKnownHeading(line: string) {
  return /^(?:PARTIDA\s+REGISTRAL|PLACA(?:\s+N[°º.]*)?|DUA\/DAM|T[IÍ]TULO|FECHA\s+DEL\s+T[IÍ]TULO|DATOS\s+DEL\s+VEH[IÍ]CULO|CATEGOR[IÍ]A|MARCA|AÑO\s+MODELO|MODELO|COLOR|N[ÚU]MERO\s+DE\s+(?:VIN|SERIE|MOTOR)|CARROCER[IÍ]A|POTENCIA|FORM\.\s*ROD\.|VERSI[ÓO]N|COMBUSTIBLE|ASIENTOS|CILINDROS|CILINDRADA|PASAJEROS|LONGITUD|P\.\s*BRUTO|RUEDAS|ALTURA|P\.\s*NETO|EJES|ANCHO|CARGA\s+[ÚU]TIL|RECORD\s+N[°º.]?|APELLIDOS\s+Y\s+NOMBRES|DNI|N[°º.]?\s+DE\s+LICENCIA|CLASE\s+CATEGOR[IÍ]A|ESTADO|FECHA\s+DE\s+(?:EXPEDICI[ÓO]N|REVALIDACI[ÓO]N|EMISI[ÓO]N)|RESTRICCIONES|DATOS\s+DE\s+SANCIONES|DETALLES\s+DE\s+PAPELETAS\s+IMPUESTAS|HORA\s+DE\s+EMISI[ÓO]N)\s*[:;]?$/i.test(line.trim());
}

function valueAfter(lines: string[], label: RegExp): string {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(label);
    if (!match) continue;
    const rest = line.slice((match.index ?? 0) + match[0].length).replace(/^\s*[:;\-–]?\s*/, '').trim();
    if (rest && !/^[N°º]?$/.test(rest)) return beforeNextField(rest);
    for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
      const next = lines[j].replace(/^[:;]\s*/, '').trim();
      if (isKnownHeading(next)) return '';
      if (next && !/^[:;]$/.test(next)) return beforeNextField(next);
    }
  }
  return '';
}

function beforeNextField(value: string) {
  return value.split(/\s+(?=(?:Año\s+Modelo|Modelo|Marca|Color|Número\s+de|Carrocería|Potencia|Form\.\s*Rod\.|Versión|Combustible|Asientos|Cilindros|Cilindrada|Pasajeros|Longitud|P\.\s*Bruto|Ruedas|Altura|P\.\s*Neto|Ejes|Ancho|Carga\s+Util)\s*[:;]?)/i)[0].trim();
}

function clean(value: string) { return value.replace(/\s+/g, ' ').replace(/[|]+$/g, '').trim(); }
function firstValue(lines: string[], labels: RegExp[]) { for (const label of labels) { const value = clean(valueAfter(lines, label)); if (value) return value; } return ''; }

export async function readTivePdf(file: File, progress: Progress): Promise<PdfProposal[]> {
  const lines = linesOf(await extractText(file, progress));
  const values: Array<[keyof UnidadTransito, string, string]> = [
    ['partida_registral', 'Partida registral', firstValue(lines, [/Partida\s+Registral/i]).match(/\b\d{7,10}\b/)?.[0] ?? ''],
    ['placa', 'Placa', (() => {
      const compact = lines.join(' ');
      const spaced = compact.match(/(\d)\s*(\d{3})\s*[-– ]?\s*([A-Z])\s*([A-Z])/i);
      return spaced ? `${spaced[1]}${spaced[2]}-${spaced[3]}${spaced[4]}` : firstValue(lines, [/Placa\s*(?:N[°º.]*)?/i]);
    })()],
    ['categoria', 'Categoría', (() => { const raw = firstValue(lines, [/Categor[ií]a/i]); return /^1[0-9]$/.test(raw) ? `L${raw.slice(1)}` : raw; })()],
    ['marca', 'Marca', firstValue(lines, [/Marca/i])],
    ['modelo', 'Modelo', firstValue(lines, [/^(?!.*Año\s+Modelo).*\bModelo\b/i])],
    ['color', 'Color', firstValue(lines, [/Color/i])],
    ['vin', 'VIN', firstValue(lines, [/N[uú]mero\s+de\s+VIN/i, /N[uú]mero\s+de\s+Serie/i])],
    ['motor', 'Número de motor', firstValue(lines, [/N[uú]mero\s+de\s+Motor/i])],
    ['carroceria', 'Carrocería', firstValue(lines, [/Carrocer[ií]a/i])],
    ['longitud', 'Longitud (m)', firstValue(lines, [/Longitud/i])],
    ['altura', 'Altura (m)', firstValue(lines, [/Altura/i])],
    ['ancho', 'Ancho (m)', firstValue(lines, [/Ancho/i])],
  ];
  const additional: Array<[string, RegExp[]]> = [
    ['Año modelo', [/Año\s+Modelo/i]], ['Número de serie', [/Número\s+de\s+Serie/i]],
    ['Potencia', [/Potencia/i]], ['Fórmula rodante', [/Form\.\s*Rod\./i]], ['Versión', [/Versión/i]],
    ['Combustible', [/Combustible/i]], ['Asientos', [/Asientos/i]], ['Cilindros', [/Cilindros/i]],
    ['Cilindrada', [/Cilindrada/i]], ['Pasajeros', [/Pasajeros/i]], ['Ruedas', [/Ruedas/i]],
    ['Ejes', [/Ejes/i]], ['Peso bruto', [/P\.\s*Bruto/i]], ['Peso neto', [/P\.\s*Neto/i]],
    ['Carga útil', [/Carga\s+Util/i]],
  ].map(([label, regexes]) => [label as string, regexes as RegExp[]]);
  const otherData = additional.map(([label, regexes]) => {
    let value = '';
    for (const regex of regexes) { value = clean(valueAfter(lines, regex)); if (value) break; }
    return value ? `${label}: ${value}` : '';
  }).filter(Boolean).join('; ');
  if (otherData) values.push(['tive_datos_adicionales', 'Otros datos de la TIVe', otherData]);
  const proposals = values.filter(([, , value]) => value).map(([key, label, value]) => ({ path: String(key), label, value }));
  if (!proposals.length) throw new Error('No se reconocieron campos de la TIVe. Revise el escaneo o complete los datos manualmente.');
  return proposals;
}

export async function readRecordPdf(file: File, progress: Progress): Promise<PdfProposal[]> {
  const lines = linesOf(await extractText(file, progress));
  const val = (rx: RegExp[]) => firstValue(lines, rx);
  const licenseNumber = val([/N[°º.]?\s+de\s+Licencia/i]);
  const category = val([/Clase\s+Categor[ií]a/i]).replace(/\s+/g, ' ');
  const status = val([/^Estado\s*:?$/i]);
  const issued = val([/Fecha\s+de\s+Expedici[oó]n/i]);
  const revalidated = val([/Fecha\s+de\s+Revalidaci[oó]n/i]);
  const restrictions = val([/Restricciones/i]);
  const sanctions = val([/DATOS\s+DE\s+SANCIONES/i]);
  const tickets = val([/DETALLES\s+DE\s+PAPELETAS\s+IMPUESTAS/i]);
  if (!licenseNumber && !sanctions && !tickets) throw new Error('No se detectaron datos del récord en el PDF.');
  const licenseData = [
    ['N.º de licencia', licenseNumber], ['Clase y categoría', category], ['Estado', status],
    ['Fecha de expedición', issued], ['Fecha de revalidación', revalidated], ['Restricciones', restrictions],
  ].filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join('; ');
  const recordData = [
    sanctions && `DATOS DE SANCIONES: ${sanctions}`,
    tickets && `DETALLES DE PAPELETAS IMPUESTAS: ${tickets}`,
  ].filter(Boolean).join('; ');
  return [
    ...(licenseData ? [{ path: 'licencia', label: 'Datos de licencia extraídos del récord', value: licenseData }] : []),
    ...(recordData ? [{ path: 'record_conductor', label: 'Sanciones y papeletas', value: recordData }] : []),
  ];
}
