// ─────────────────────────────────────────────────────────────────────────────
// Parser determinista del Acta de Intervención Policial (sin IA, sin red).
// Solo PROPONE datos: cada propuesta lleva el fragmento de origen, su posición
// en el texto y un nivel de confianza. El usuario acepta, edita o descarta.
// ─────────────────────────────────────────────────────────────────────────────
import { ConfidenceLevel, ParsedProposal, ProposalCandidate, ProposalTarget, UTType } from '../types';
import { formatDateToDDMMMAAAA, formatTimeHHMM } from '../utils/dateUtils';
import { formatFullName, displayName } from '../utils/nameUtils';

export interface ParseResult {
  text: string; // texto normalizado: los offsets se refieren a él
  proposals: ParsedProposal[];
  detectedUTCount: number;
  detectedUTTypes: UTType[];
  utCountConfidence: ConfidenceLevel | null;
  utCountSnippet: string;
  accidentTypeHints: string[];
  hasDeceased: boolean;
  hasMinors: boolean;
}

const L = 'A-ZÁÉÍÓÚÜÑ'; // letras en mayúscula (el parser trabaja con flag i)
const NAME = `[${L}]+(?:\\s+[${L}]+){1,6}?`;
const DNI_RE = /D\.?\s?N\.?\s?I\.?\s*(?:N[°º.]?\s*)?:?\s*(\d{7,9})\b/i;
const PLACEHOLDER = /X{3,}/i;

// Abreviaturas que NO terminan una oración aunque lleven punto.
const ABREV = new Set([
  'AV', 'JR', 'CA', 'CDRA', 'CUADRA', 'PSJE', 'PJE', 'MZ', 'MZA', 'LT', 'URB', 'PROL', 'KM', 'N', 'NRO', 'NO',
  'DR', 'DRA', 'SR', 'SRA', 'SRTA', 'S1', 'S2', 'S3', 'SB', 'ST1', 'ST2', 'ST3', 'SO1', 'SO2', 'SO3', 'SS',
  'ALF', 'TNTE', 'TTE', 'CAP', 'MAY', 'CMDTE', 'CRNL', 'GRAL', 'PNP', 'UU', 'MM', 'APROX', 'AA', 'HH', 'EE',
  'CIA', 'COM', 'CPNP', 'DPTO', 'INT', 'ESQ', 'PRLG', 'CAL', 'C', 'S', 'E', 'O', 'P', 'A', 'J',
]);

/** Índice del fin de la oración que empieza en `from` (respeta abreviaturas como AV., JR., CDRA.). */
function sentenceEnd(text: string, from: number, limit = text.length): number {
  for (let i = from; i < limit; i++) {
    const ch = text[i];
    if (ch === '\n') return i;
    if (ch === '.' && (i + 1 >= limit || /\s/.test(text[i + 1]))) {
      const word = text.slice(Math.max(from, i - 8), i).split(/[\s(,;:]/).pop() ?? '';
      if (ABREV.has(word.toUpperCase().replace(/\./g, ''))) continue;
      if (/^\d+$/.test(word) && /^\s*\d/.test(text.slice(i + 1, i + 3))) continue;
      return i;
    }
  }
  return limit;
}

const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s,;:.-]+|[\s,;:-]+$/g, '').trim();

export function parseActaIntervencion(actaText: string): ParseResult {
  const text = (actaText || '').replace(/\r\n?/g, '\n');
  const proposals: ParsedProposal[] = [];
  let seq = 1;

  const add = (
    target: ProposalTarget, label: string, value: string, start: number, end: number,
    confidence: ConfidenceLevel, candidates?: ProposalCandidate[],
  ) => {
    const v = clean(value);
    if (!v || PLACEHOLDER.test(v)) return;
    proposals.push({
      id: `p${seq++}`, target, label, value: v,
      snippet: text.slice(start, end).replace(/\s+/g, ' ').trim(),
      start, end, confidence, status: 'pendiente',
      candidates: candidates && candidates.length > 1 ? candidates : undefined,
    });
  };

  /** Todas las coincidencias de un patrón (con flag g). */
  const all = (re: RegExp, src = text) => [...src.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))];

  // ── 1. Fecha y hora de intervención / término ────────────────────────────
  const DATE = `(\\d{1,2}\\s*[${L}]{3,10}\\.?\\s*\\d{4}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{1,2}\\s+DE\\s+[${L}]+\\s+DEL?\\s+\\d{4})`;
  const siendo = all(new RegExp(`SIENDO\\s+LAS\\s+(\\d{1,2}[:.]\\d{2})\\s*(?:HORAS|HRS?\\.?)?\\s*(?:APROX(?:IMADAMENTE)?\\.?)?[,\\s]*(?:DEL\\s+D[IÍ]A|DEL|DE\\s+LA\\s+FECHA|DE\\s+HOY)?\\s*${DATE}?`, 'i'));
  const isClosing = (m: RegExpMatchArray) => /CONCLU|CULMIN|FINALIZ|TERMIN|SE\s+DA\s+POR/i.test(text.slice(m.index!, m.index! + m[0].length + 120));
  const inicio = siendo.find(m => !isClosing(m));
  if (inicio) {
    const s = inicio.index!, e = s + inicio[0].length;
    add({ scope: 'caso', key: 'hora_intervencion' }, 'Hora de intervención', formatTimeHHMM(inicio[1].replace('.', ':')), s, e, 'alta');
    if (inicio[2]) add({ scope: 'caso', key: 'fecha_intervencion' }, 'Fecha de intervención', formatDateToDDMMMAAAA(inicio[2].replace(/\.(?=\s*\d{4})/, '')), s, e, 'alta');
  }
  const termino = [...siendo].reverse().find(isClosing);
  if (termino && termino !== inicio) {
    const s = termino.index!, e = s + termino[0].length;
    add({ scope: 'caso', key: 'hora_termino_acta' }, 'Hora de término del acta', formatTimeHHMM(termino[1].replace('.', ':')), s, e, 'media');
    if (termino[2]) add({ scope: 'caso', key: 'fecha_termino_acta' }, 'Fecha de término del acta', formatDateToDDMMMAAAA(termino[2]), s, e, 'media');
  }

  // ── 2. Distrito y jurisdicción ───────────────────────────────────────────
  const distritos = all(new RegExp(`DISTRITO\\s+DE\\s+([${L} ]+?)(?=\\s*[,.;\\n]|\\s+SIENDO|\\s+PROVINCIA|\\s+JURISDICCI|\\s+A\\s+LA\\s+|\\s+DONDE)`, 'i'));
  const distritoVals = [...new Set(distritos.map(m => clean(m[1]).toUpperCase()))];

  const juris = all(new RegExp(`JURISDICCI[OÓ]N\\s+(?:POLICIAL\\s+)?DE\\s+LA\\s+(?:COMISAR[IÍ]A\\s+PNP|CPNP|CIA\\.?\\s*PNP|COMISAR[IÍ]A)\\s+([${L} ]+?)(?=\\s*[,.;\\n(]|\\s+LUGAR|\\s+DONDE)`, 'i'));
  if (juris.length) {
    const cands = uniqueCandidates(juris.map(m => ({ value: `COMISARÍA PNP ${clean(m[1]).toUpperCase()}`, m })));
    const m = juris[0];
    add({ scope: 'caso', key: 'jurisdiccion' }, 'Jurisdicción policial', cands[0].value, m.index!, m.index! + m[0].length, cands.length > 1 ? 'media' : 'alta', cands);
  } else {
    const com = text.match(new RegExp(`(?:COMISAR[IÍ]A\\s+PNP|CPNP)\\s+([${L} ]+?)(?=\\s*[-,.;\\n]|\\s+SECCI)`, 'i'));
    if (com) add({ scope: 'caso', key: 'jurisdiccion' }, 'Jurisdicción policial (comisaría mencionada)', `COMISARÍA PNP ${clean(com[1]).toUpperCase()}`, com.index!, com.index! + com[0].length, 'baja');
  }

  // ── 3. Lugar ─────────────────────────────────────────────────────────────
  const VIA = `(?:LA\\s+|EL\\s+)?(?:INTERSECCI[OÓ]N|CRUCE|CDRA\\.?|CUADRA|AV(?:ENIDA)?\\.?|CALLE|CA\\.|JR\\.?|JIR[OÓ]N|PSJE\\.?|PASAJE|CARRETERA|PANAMERICANA|PROLONGACI[OÓ]N|PROL\\.?|ALAMEDA|ÓVALO|OVALO|KM\\.?)`;
  const lugarRes = [
    new RegExp(`A\\s+LA\\s+ALTURA\\s+DE(?:L)?\\s+(${VIA}[\\s\\S]*)`, 'i'),
    new RegExp(`(?:CONSTITUIMOS|CONSTITUY[OÓ]|CONSTITUYENDO(?:NOS|SE)?|CONSTITUIDOS)\\s+(?:AL?|EN)\\s+(${VIA}[\\s\\S]*)`, 'i'),
    new RegExp(`(?:\\bEN|\\bA)\\s+(LA\\s+INTERSECCI[OÓ]N\\s+DE[\\s\\S]*)`, 'i'),
  ];
  const lugares: { value: string; start: number; end: number }[] = [];
  for (const re of lugarRes) {
    for (const m of all(re)) {
      const gStart = m.index! + m[0].length - m[1].length;
      let gEnd = sentenceEnd(text, gStart);
      const stop = text.slice(gStart, gEnd).search(/,\s*(?:DISTRITO|JURISDICCI|LUGAR|DONDE|EN\s+EL\s+DISTRITO|SE\s+(?:HABR|PRODUJ|SUSCIT))|\s+(?:LUGAR\s+DONDE|DONDE\s+SE|DISTRITO\s+DE|JURISDICCI)/i);
      if (stop >= 0) gEnd = gStart + stop;
      const value = clean(text.slice(gStart, gEnd));
      if (value.length < 5) continue;
      if (lugares.some(l => gStart < l.end && gEnd > l.start)) continue; // solapado con uno ya encontrado
      lugares.push({ value, start: m.index!, end: gEnd });
    }
  }
  lugares.sort((a, b) => a.start - b.start);
  if (lugares.length) {
    const dist = distritoVals.length === 1 ? `, DISTRITO DE ${distritoVals[0]}` : '';
    const cands = lugares.map(l => ({ value: l.value + dist, snippet: text.slice(l.start, l.end), start: l.start, end: l.end }));
    add({ scope: 'caso', key: 'lugar' }, 'Lugar del hecho', cands[0].value, lugares[0].start, lugares[0].end, lugares.length > 1 ? 'media' : 'alta', cands);
  }

  // ── 4. Personal PNP interviniente y unidad móvil ─────────────────────────
  const GRADO = '(?:S[1-3]|SB|ST[1-3]|SO[1-3]|SS|ALF|TNTE|TTE|CAP|MAY|CMDTE|CRNL|SUB\\s*OFICIAL|SUBOFICIAL)\\.?\\s*PNP';
  const suscrito = text.match(new RegExp(`EL\\s+SUSCRITO,?\\s+(${GRADO}\\s+[${L} ]+?)(?=\\s*,|\\s+EN\\s+COMPA|\\s+A\\s+BORDO|\\s+DE\\s+SERVICIO)`, 'i'));
  if (suscrito) add({ scope: 'caso', key: 'efectivo_policial.generales' }, 'Efectivo policial interviniente', clean(suscrito[1]), suscrito.index!, suscrito.index! + suscrito[0].length, 'media');
  const compania = text.match(new RegExp(`EN\\s+COMPA[ÑN][IÍ]A\\s+DE(?:L)?\\s+(${GRADO}\\s+[${L} ]+?)(?=\\s*[,.;]|\\s+A\\s+BORDO)`, 'i'));
  const uumm = text.match(/(?:A\s+BORDO\s+DE(?:L)?\s+(?:LA\s+)?)?(?:UU\.?\s*MM\.?|UNIDAD\s+M[OÓ]VIL|PATRULLERO)\s*(?:N[°º.]?\s*)?(?:PATRULLERO\s+)?(?:DE\s+PLACA\s+)?([A-Z]{1,3}-?\d{3,6})/i);
  if (compania || uumm) {
    const parts = [compania ? `En compañía del ${clean(compania[1])}` : '', uumm ? `a bordo de la UU.MM. ${uumm[1].toUpperCase()}` : ''].filter(Boolean);
    const first = compania ?? uumm!;
    const last = uumm ?? compania!;
    add({ scope: 'caso', key: 'efectivo_policial.observaciones' }, 'Personal acompañante / unidad móvil', parts.join(', ') + '.', first.index!, last.index! + last[0].length, 'media');
  }

  // ── 5. Secciones especiales (daños / ocupantes) ──────────────────────────
  // Se enmascaran para que su "UT1:" interno no se confunda con el inicio de una UT.
  const SEC = /\b(DA[ÑN]OS(?:\s+MATERIALES)?(?:\s+PRELIMINARES)?|OCUPANTES?|PASAJEROS?|LESIONADOS?|HERIDOS?|AGRAVIADOS?)\b\s*(?:DE\s+LA\s+|DEL\s+|EN\s+LA\s+)?(?:(?:UT|UNIDAD(?:\s+DE\s+TR[AÁ]NSITO)?)\s*[-–]?\s*N?[°º]?\s*0?(\d{1,2}))?\s*:/gi;
  const SUB_UT = /\bUT\s*[-–]?\s*0?(\d{1,2})\s*[:.\-–]/gi;
  const HARD_STOP = /\b(?:DOCUMENTOS\s+(?:Y\s+ESPECIES|RECIBIDOS)|ESPECIES\s+(?:Y|RECEPCION|INCAUT|RECOG)|SIENDO\s+LAS|SE\s+DA\s+POR\s+CONCLUIDA)/i;
  const secMatches = [...text.matchAll(SEC)];
  interface Section { kind: 'danos' | 'ocupantes'; ut: number | null; start: number; contentStart: number; end: number }
  const sections: Section[] = [];
  secMatches.forEach((m, i) => {
    const kind: Section['kind'] = /^DA/i.test(m[1]) ? 'danos' : 'ocupantes';
    const contentStart = m.index! + m[0].length;
    const nextSec = secMatches[i + 1]?.index ?? text.length;
    const rest = text.slice(contentStart, nextSec);
    const hard = rest.search(HARD_STOP);
    let limit = contentStart + (hard >= 0 ? hard : rest.length);
    const para = text.slice(contentStart, limit).search(/\n\s*\n/);
    if (para >= 0) limit = contentStart + para;
    if (m[2]) {
      // "DAÑOS MATERIALES UT1: …" → hasta fin de línea o siguiente "UTn:"
      const seg = text.slice(contentStart, limit);
      const nl = seg.indexOf('\n');
      SUB_UT.lastIndex = 0;
      const nx = SUB_UT.exec(seg);
      const ends = [nl, nx ? nx.index : -1].filter(x => x >= 0);
      sections.push({ kind, ut: +m[2], start: m.index!, contentStart, end: contentStart + (ends.length ? Math.min(...ends) : seg.length) });
      return;
    }
    const seg = text.slice(contentStart, limit);
    const subs = [...seg.matchAll(SUB_UT)];
    if (subs.length && subs[0].index! < 5) {
      // "DAÑOS MATERIALES: UT1: … UT2: …" → una sección por UT
      subs.forEach((s, j) => {
        const cs = contentStart + s.index! + s[0].length;
        const ce = j + 1 < subs.length ? contentStart + subs[j + 1].index! : contentStart + seg.length;
        sections.push({ kind, ut: +s[1], start: j === 0 ? m.index! : contentStart + s.index!, contentStart: cs, end: ce });
      });
    } else {
      // "OCUPANTES: …" sin número → pertenece a la UT donde aparece (se resuelve luego)
      const nl = seg.search(/\n/);
      SUB_UT.lastIndex = 0;
      const nx = SUB_UT.exec(seg);
      const ends = [nl, nx ? nx.index : -1].filter(x => x >= 0);
      sections.push({ kind, ut: null, start: m.index!, contentStart, end: contentStart + (ends.length ? Math.min(...ends) : seg.length) });
    }
  });
  let masked = text;
  for (const s of sections) masked = masked.slice(0, s.start) + ' '.repeat(s.end - s.start) + masked.slice(s.end);

  // ── 6. Unidades de tránsito ──────────────────────────────────────────────
  const HEADER = /(?:\bUT\s*[-–]?\s*0?(\d{1,2})|\bUNIDAD\s+DE\s+TR[AÁ]NSITO\s*(?:N[°º.]?\s*)?0?(\d{1,2}))\s*[:.\-–]/gi;
  const headers: { num: number; index: number; len: number }[] = [];
  for (const m of masked.matchAll(HEADER)) {
    const num = +(m[1] ?? m[2]);
    if (!headers.some(h => h.num === num)) headers.push({ num, index: m.index!, len: m[0].length });
  }
  headers.sort((a, b) => a.index - b.index);
  const closing = text.search(/SIENDO\s+LAS[^\n]{0,80}(?:CONCLU|CULMIN|FINALIZ)|\bDOCUMENTOS\s+Y\s+ESPECIES|\bESPECIES\s+(?:Y\s+DOCUMENTOS\s+)?(?:RECEPCION|INCAUT|RECOG)/i);

  const blocks = headers.map((h, i) => {
    let end = i + 1 < headers.length ? headers[i + 1].index : text.length;
    if (closing > h.index && closing < end) end = closing;
    return { num: h.num, start: h.index, bodyStart: h.index + h.len, end };
  });

  let utCountConfidence: ConfidenceLevel | null = null;
  let utCountSnippet = '';
  let detectedCount = blocks.length;
  if (blocks.length) {
    utCountConfidence = 'alta';
    utCountSnippet = blocks.map(b => `UT${b.num}`).join(', ');
  } else {
    const NUMS: Record<string, number> = { DOS: 2, TRES: 3, CUATRO: 4, CINCO: 5 };
    const cm = text.match(/\b(DOS|TRES|CUATRO|CINCO)\s*(?:\(\s*0?(\d)\s*\))?\s*(?:VEH[IÍ]CULOS|UNIDADES)/i);
    if (cm) {
      detectedCount = cm[2] ? +cm[2] : NUMS[cm[1].toUpperCase()];
      utCountConfidence = 'media';
      utCountSnippet = cm[0];
    }
  }

  const detectedUTTypes: UTType[] = [];
  let hasMinors = /MENOR\s+DE\s+EDAD/i.test(text);
  const minorCheck = (edad?: string) => { if (edad && +edad < 18) hasMinors = true; };

  blocks.forEach((b, idx) => {
    const raw = masked.slice(b.bodyStart, b.end);
    const off = b.bodyStart;
    const head = raw.slice(0, 120);
    let tipo: UTType = 'vehiculo';
    if (/PEAT[OÓ]N/i.test(head)) tipo = 'peaton';
    else if (/MOTO|TRIMOTO|BICICLETA|CUATRIMOTO|MOTOCARGA/i.test(head)) tipo = 'motocicleta_menor';
    else if (/\b(ANIMAL|SEMOVIENTE|CAN|PERRO|CABALLO|VACUNO|OBJETO|OBST[AÁ]CULO|POSTE|[AÁ]RBOL|MURO)\b/i.test(head)) tipo = 'otro';
    detectedUTTypes.push(tipo);
    const U = `UT-${b.num}`;
    const t = (key: string): ProposalTarget => ({ scope: 'ut', utIndex: idx, key });
    const at = (m: RegExpMatchArray) => [off + m.index!, off + m.index! + m[0].length] as const;

    if (tipo === 'otro') {
      const e = sentenceEnd(raw, 0);
      add(t('descripcion'), `${U}: Descripción`, raw.slice(0, e), off, off + e, 'media');
    }

    if (tipo === 'vehiculo' || tipo === 'motocicleta_menor') {
      const carr = head.match(/\b(AUTOM[OÓ]VIL|STATION\s+WAGON|CAMIONETA(?:\s+RURAL|\s+PICK\s*UP|\s+PANEL|\s+SUV)?|PICK\s*UP|MINIB[UÚ]S|MICROB[UÚ]S|[OÓ]MNIBUS|COMBI|BUS|CAMI[OÓ]N(?:\s+FURG[OÓ]N)?|TRACTO\s*CAMI[OÓ]N|VOLQUETE|FURG[OÓ]N|MOTOCICLETA|MOTO\s+LINEAL|MOTOTAX[IÍ]|TRIMOTO(?:\s+DE\s+(?:PASAJEROS|CARGA))?|MOTOCARGA|CUATRIMOTO|BICICLETA)\b/i);
      if (carr) add(t('carroceria'), `${U}: Carrocería / clase`, carr[1].toUpperCase().replace(/\s+/g, ' '), ...at(carr), 'alta');

      const placa = raw.match(/PLACA\s+(?:DE\s+RODAJE\s+)?(?:N[°º.]?\s*)?:?\s*([A-Z0-9]{1,4}\s?[-–]\s?[A-Z0-9]{2,4})\b/i);
      const sinPlaca = raw.match(/\bSIN\s+PLACA(?:\s+DE\s+RODAJE)?\b/i);
      if (placa) add(t('placa'), `${U}: Placa`, placa[1].toUpperCase().replace(/\s/g, '').replace('–', '-'), ...at(placa), 'alta');
      else if (sinPlaca) add(t('placa'), `${U}: Placa`, 'SIN PLACA', ...at(sinPlaca), 'media');
      else {
        const bare = raw.match(/\b([A-Z0-9]{3}-[A-Z0-9]{3})\b/i);
        if (bare) add(t('placa'), `${U}: Placa (sin palabra "PLACA")`, bare[1].toUpperCase(), ...at(bare), 'baja');
      }

      const STOP = '(?=\\s*[,;]|\\.\\s|\\s+(?:MODELO|COLOR|DE\\s+COLOR|CON\\s+PLACA|DE\\s+PLACA|PLACA|A[ÑN]O|CARROCER|EL\\s+CUAL|LA\\s+CUAL|QUIEN|CONDUCID))';
      const marca = raw.match(new RegExp(`MARCA\\s*:?\\s*([A-Z0-9${L}][A-Z0-9${L}&\\- ]*?)${STOP}`, 'i'));
      if (marca) add(t('marca'), `${U}: Marca`, marca[1].toUpperCase(), ...at(marca), 'alta');
      const modelo = raw.match(new RegExp(`MODELO\\s*:?\\s*([A-Z0-9${L}][A-Z0-9${L}\\-/ ]*?)${STOP}`, 'i'));
      if (modelo) add(t('modelo'), `${U}: Modelo`, modelo[1].toUpperCase(), ...at(modelo), 'alta');
      const color = raw.match(new RegExp(`COLOR(?:ES)?\\s*:?\\s*([${L}][${L} /]*?)${STOP.replace('|COLOR|DE\\s+COLOR', '')}`, 'i'));
      if (color) add(t('color'), `${U}: Color`, color[1].toUpperCase(), ...at(color), 'alta');

      const sent = raw.match(new RegExp(`(?:CIRCULABA|TRANSITABA|DESPLAZABA|SE\\s+DESPLAZABA|IBA)\\s+(?:POR\\s+|EN\\s+)?((?:LA\\s+|EL\\s+)?(?:AV(?:ENIDA)?\\.?|CALLE|CA\\.|JR\\.?|JIR[OÓ]N|PSJE\\.?|PASAJE|CARRETERA|PANAMERICANA|PROLONGACI[OÓ]N|PROL\\.?|ALAMEDA|V[IÍ]A)\\s[^,\\n]*?)\\s*,?\\s*(?:EN\\s+)?(?:SENTIDO|DIRECCI[OÓ]N)\\s+(?:DE\\s+)?([${L}]+\\s+A\\s+[${L}]+)`, 'i'));
      if (sent) {
        add(t('via_circulacion'), `${U}: Vía de circulación (preliminar según acta)`, sent[1], ...at(sent), 'media');
        add(t('sentido_circulacion_acta'), `${U}: Sentido de circulación (preliminar según acta)`, sent[2].toUpperCase(), ...at(sent), 'media');
      }
    }

    // Persona: conductor o peatón
    const personRe = tipo === 'peaton'
      ? new RegExp(`(?:IDENTIFICAD[OA]\\s+(?:COMO|CON\\s+EL\\s+NOMBRE\\s+DE)?|LA\\s+PERSONA\\s+DE|DE\\s+NOMBRE|RESPONDE\\s+AL\\s+NOMBRE\\s+DE)\\s*:?\\s*(${NAME})\\s*(?:\\(\\s*(\\d{1,3})\\s*(?:A[ÑN]OS)?\\s*\\)|,|\\s+DE\\s+(\\d{1,3})\\s+A[ÑN]OS|\\s+IDENTIFICAD|\\s+CON\\s+DNI|\\s+DNI|\\s+QUIEN)`, 'i')
      : new RegExp(`CONDUCID[OA]\\s+POR\\s+(?:EL\\s+|LA\\s+)?(?:PERSONA\\s+DE\\s*:?\\s*|CONDUCTOR\\s*:?\\s*|CIUDADAN[OA]\\s*:?\\s*|SR[A]?\\.?\\s*)?:?\\s*(${NAME})\\s*(?:\\(\\s*(\\d{1,3})\\s*(?:A[ÑN]OS)?\\s*\\)|,|\\s+DE\\s+(\\d{1,3})\\s+A[ÑN]OS|\\s+IDENTIFICAD|\\s+CON\\s+DNI|\\s+DNI|\\s+QUIEN)`, 'i');
    const person = raw.match(personRe);
    const quien = tipo === 'peaton' ? 'Peatón' : 'Conductor';
    if (person) {
      const nm = formatFullName(person[1]);
      const [s, e] = at(person);
      add(t('nombres'), `${U}: ${quien} – nombres`, nm.nombres, s, e, 'alta');
      add(t('apellidos'), `${U}: ${quien} – apellidos (últimas 2 palabras)`, nm.apellidos, s, e, nm.apellidos.split(' ').length === 2 ? 'alta' : 'media');
      const edad = person[2] ?? person[3];
      if (edad) { add(t('edad'), `${U}: ${quien} – edad (según acta)`, edad, s, e, 'alta'); minorCheck(edad); }
    }
    const fromPerson = person ? person.index! : 0;
    const dniM = raw.slice(fromPerson).match(DNI_RE);
    if (dniM) {
      const s = off + fromPerson + dniM.index!;
      add(t('dni'), `${U}: ${quien} – DNI`, dniM[1], s, s + dniM[0].length, dniM[1].length === 8 ? 'alta' : 'baja');
    }

    const dom = raw.match(/(?:CON\s+)?DOMICILI(?:O|AD[OA])\s+(?:REAL\s+)?(?:EN\s*)?:?\s*/i);
    if (dom) {
      const s = dom.index! + dom[0].length;
      const e = sentenceEnd(raw, s);
      const stop = raw.slice(s, e).search(/,\s*(?:QUIEN|CON\s+DNI|IDENTIFICAD|EL\s+CUAL|CELULAR)/i);
      add(t('domicilio'), `${U}: ${quien} – domicilio`, raw.slice(s, stop >= 0 ? s + stop : e), off + dom.index!, off + e, 'media');
    }

    const ver = raw.match(/MANIFEST[OÓ]\s*(?:QUE)?\s*:?\s*/i);
    if (ver) {
      const s = ver.index! + ver[0].length;
      const nl = raw.indexOf('\n', s);
      const e = nl >= 0 ? nl : raw.length;
      add(t('version_acta'), `${U}: Versión preliminar (acta)`, raw.slice(s, e), off + ver.index!, off + e, 'media');
    }

    // Atención médica de la persona (conductor/peatón)
    const med = medicalInfo(raw);
    if (med.centro) add(t('lesiones_centro'), `${U}: ${quien} – centro médico`, med.centro.v, off + med.centro.s, off + med.centro.e, 'media');
    if (med.medico) add(t('lesiones_medico'), `${U}: ${quien} – médico`, med.medico.v, off + med.medico.s, off + med.medico.e, 'media');
    if (med.cmp) add(t('lesiones_cmp'), `${U}: ${quien} – CMP`, med.cmp.v, off + med.cmp.s, off + med.cmp.e, 'alta');
    if (med.diag) add(t('lesiones_diagnostico'), `${U}: ${quien} – diagnóstico`, med.diag.v, off + med.diag.s, off + med.diag.e, 'media');

    if (tipo === 'peaton') {
      const act = raw.match(/QUIEN\s+(?:SE\s+ENCONTRABA|TRANSITABA|CRUZABA|CAMINABA|ESTABA)\s*/i);
      if (act) {
        const e = sentenceEnd(raw, act.index!);
        const seg = raw.slice(act.index! + 'QUIEN '.length, e);
        const cut = seg.search(/,\s*(?:SIENDO|EVACUAD|TRASLADAD|QUIEN|CON\s+DIAGN)/i);
        add(t('peaton_actividad'), `${U}: Peatón – actividad en el lugar`, cut >= 0 ? seg.slice(0, cut) : seg, off + act.index!, off + e, 'baja');
      }
    }

    const fal = raw.match(/FALLECI|OCCISO|SIN\s+SIGNOS\s+VITALES|CAD[AÁ]VER|PERDI[OÓ]\s+LA\s+VIDA/i);
    if (fal) add({ scope: 'flag_fallecido', utIndex: idx }, `${U}: posible FALLECIDO → activar necropsia / levantamiento`, 'Sí', off + fal.index!, off + fal.index! + fal[0].length, 'media');
  });

  // Secciones de daños / ocupantes → UT
  const blockIndexFor = (pos: number) => blocks.findIndex(b => pos >= b.start && pos < b.end);
  const utIndexForNum = (num: number) => blocks.findIndex(b => b.num === num);
  for (const s of sections) {
    let idx = s.ut !== null ? utIndexForNum(s.ut) : blockIndexFor(s.start);
    if (idx < 0 && s.ut !== null) idx = s.ut - 1; // UT no encabezada, pero numerada
    if (idx < 0) continue;
    const U = `UT-${blocks[idx]?.num ?? idx + 1}`;
    const content = text.slice(s.contentStart, s.end);
    if (s.kind === 'danos') {
      add({ scope: 'ut', utIndex: idx, key: 'danos_preliminares_acta' }, `${U}: Daños preliminares (acta)`, content, s.start, s.end, 'alta');
      continue;
    }
    for (const piece of splitPersons(content)) {
      const oc = parseOcupante(piece.text);
      if (!oc) continue;
      minorCheck(oc.edad);
      const s0 = s.contentStart + piece.start;
      add({ scope: 'ocupante', utIndex: idx }, `${U}: Ocupante – ${oc.nombres}`, JSON.stringify(oc), s0, s0 + piece.text.length, oc.edad || oc.dni ? 'alta' : 'media');
    }
  }

  // ── 7. Documentos y especies ─────────────────────────────────────────────
  const docSec = text.match(/(?:DOCUMENTOS\s+Y\s+ESPECIES|ESPECIES\s+Y\s+DOCUMENTOS|ESPECIES\s+(?:RECEPCIONAD|INCAUTAD|RECOGID)[A-Z]*|DOCUMENTOS\s+RECIBIDOS|SE\s+RECEPCION[OÓ]|SE\s+INCAUT[OÓ])\s*:?/i);
  const docFrom = docSec ? docSec.index! : -1;
  if (docFrom >= 0) {
    const nl = text.indexOf('\n', docFrom);
    const docTo = nl >= 0 ? nl : text.length;
    const seg = text.slice(docFrom, docTo);
    const ITEMS = [
      /LICENCIAS?\s+DE\s+CONDUCIR\s*(?:N[°º.]?\s*)?(?:[A-Z]?\d{6,9}(?:\s*(?:Y|,)\s*[A-Z]?\d{6,9})*)?/gi,
      /TARJETAS?\s+DE\s+IDENTIFICACI[OÓ]N\s+VEHICULAR(?:\s+ELECTR[OÓ]NICAS?)?/gi,
      /CERTIFICADOS?\s+DE\s+INSPECCI[OÓ]N\s+(?:T[EÉ]CNICA\s+)?VEHICULAR/gi,
      /(?:CERTIFICADOS?\s+(?:DEL?\s+)?)?SOAT(?:\s+RESPECTIVOS?)?/gi,
      /(?:JUEGOS?\s+DE\s+)?LLAVES?(?:\s+DE\s+(?:CONTACTO|ENCENDIDO))?/gi,
      /ACTAS?\s+DE\s+[A-ZÁÉÍÓÚÑ ]+?(?=[,.;]|\s+Y\s)/gi,
      /D\.?N\.?I\.?\s+(?:F[IÍ]SICO|ORIGINAL)/gi,
    ];
    for (const re of ITEMS) {
      for (const m of seg.matchAll(re)) {
        const v = clean(m[0]);
        const pretty = v.charAt(0) + v.slice(1).toLocaleLowerCase('es-PE');
        add({ scope: 'lista', key: 'documentos_recibidos' }, 'Documento / especie recibida', pretty.replace(/\bsoat\b/i, 'SOAT').replace(/\bn[°º]/i, 'N°').replace(/\b([a-z]\d{6,9})\b/gi, x => x.toUpperCase()), docFrom + m.index!, docFrom + m.index! + m[0].length, 'media');
      }
    }
  }

  // ── 8. Pistas NO vinculantes de clase de accidente ───────────────────────
  const hints: string[] = [];
  const HINTS: [RegExp, string][] = [
    [/CHOQU|COLISI|IMPACT[OÓA]|EMBIST|ENVIST|EMVIST|EMBESTI/i, 'Choque'],
    [/ATROPELL/i, 'Atropello'],
    [/VOLCAD|VOLCO|VOLCÓ|VUELCO/i, 'Volcadura'],
    [/DESPIST/i, 'Despiste'],
    [/CA[IÍ]DA\s+DE\s+(?:PASAJERO|OCUPANTE)/i, 'Caída de pasajero'],
    [/INCENDI/i, 'Incendio de vehículo'],
  ];
  HINTS.forEach(([re, h]) => { if (re.test(text)) hints.push(h); });

  const hasDeceased = /FALLECID|OCCISO|SIN\s+SIGNOS\s+VITALES|CAD[AÁ]VER|PERDI[OÓ]\s+LA\s+VIDA/i.test(text);

  return {
    text,
    proposals,
    detectedUTCount: detectedCount,
    detectedUTTypes,
    utCountConfidence,
    utCountSnippet,
    accidentTypeHints: hints,
    hasDeceased,
    hasMinors,
  };
}

function uniqueCandidates(list: { value: string; m: RegExpMatchArray }[]): ProposalCandidate[] {
  const out: ProposalCandidate[] = [];
  for (const { value, m } of list) {
    if (out.some(o => o.value === value)) continue;
    out.push({ value, snippet: m[0], start: m.index!, end: m.index! + m[0].length });
  }
  return out;
}

interface Hit { v: string; s: number; e: number }

/** Centro médico, médico, CMP y diagnóstico dentro de un fragmento. */
function medicalInfo(raw: string): { centro?: Hit; medico?: Hit; cmp?: Hit; diag?: Hit; traslado?: Hit } {
  const out: { centro?: Hit; medico?: Hit; cmp?: Hit; diag?: Hit; traslado?: Hit } = {};
  const c = raw.match(/(?:TRASLADAD[OA]S?|EVACUAD[OA]S?|CONDUCID[OA]S?|LLEVAD[OA]S?|INTERNAD[OA]S?)\s+(?:DE\s+EMERGENCIA\s+)?(?:A(?:L)?|EN(?:\s+EL|\s+LA)?)\s+(?:LA\s+|EL\s+)?((?:CL[IÍ]NICA|HOSPITAL|POSTA(?:\s+M[EÉ]DICA)?|CENTRO\s+DE\s+SALUD|POLICL[IÍ]NICO|ESSALUD|SANIDAD|EMERGENCIA)[^,.;\n]*)/i);
  if (c) {
    const v = c[1].split(/\s+(?:POR|DONDE|SIENDO|ATENDID[OA]|CON\s+DIAGN|PARA)\s/i)[0];
    out.centro = { v: clean(v), s: c.index!, e: c.index! + c[0].length };
  }
  const tr = raw.match(/(?:TRASLADAD[OA]S?|EVACUAD[OA]S?)[^.;\n]*?\bPOR\s+(?:PERSONAL\s+(?:DE(?:L)?\s+)?)?((?:LA\s+|EL\s+)?[A-ZÁÉÍÓÚÑ]+(?:\s+(?:DE\s+|DEL\s+)?[A-ZÁÉÍÓÚÑ]+){0,3}?)(?=\s*[,.;]|\s+(?:ATENDID|SIENDO|DONDE|AL\s|A\s+LA))/i);
  if (tr && !/^(EL|LA)$/i.test(tr[1])) out.traslado = { v: clean(tr[1]), s: tr.index!, e: tr.index! + tr[0].length };
  const m = raw.match(/M[EÉ]DICO\s+(?:DE\s+TURNO|DE\s+GUARDIA|TRATANTE)?\s*:?\s*(?:DR\.?|DRA\.?)?\s*([A-ZÁÉÍÓÚÑ]+(?:\s+[A-ZÁÉÍÓÚÑ]+){1,5}?)(?=\s*[,.;(]|\s+CON\s|\s+CMP|\s+C\.M\.P)/i);
  if (m && !/^(DE|TURNO|GUARDIA)$/i.test(m[1])) out.medico = { v: clean(m[1]), s: m.index!, e: m.index! + m[0].length };
  const p = raw.match(/C\.?\s?M\.?\s?P\.?\s*(?:N[°º.]?\s*)?:?\s*(\d{3,6})/i);
  if (p) out.cmp = { v: p[1], s: p.index!, e: p.index! + p[0].length };
  const d = raw.match(/DIAGN[OÓ]STICO\s*(?:PRESUNTIVO|M[EÉ]DICO)?\s*:?\s*/i);
  if (d) {
    const s = d.index! + d[0].length;
    const e = sentenceEnd(raw, s);
    out.diag = { v: clean(raw.slice(s, e)), s: d.index!, e };
  }
  return out;
}

/** Divide una lista de ocupantes en personas. */
function splitPersons(content: string): { text: string; start: number }[] {
  const cuts = new Set<number>([0]);
  for (const m of content.matchAll(/;|\n|(?=\b(?:Y\s+)?(?:LA\s+PERSONA\s+DE|EL\s+MENOR|LA\s+MENOR|EL\s+SR\.?|LA\s+SRA\.?)\b)|(?=(?:^|\s)\d{1,2}[.)-]\s+[A-ZÁÉÍÓÚÑ])/gi)) {
    cuts.add(m.index! + (m[0] === ';' || m[0] === '\n' ? 1 : 0));
  }
  const arr = [...cuts].sort((a, b) => a - b);
  return arr
    .map((s, i) => ({ start: s, text: content.slice(s, arr[i + 1] ?? content.length) }))
    .filter(p => p.text.trim().length > 3);
}

/** Datos de un ocupante. Nunca completa campos que no estén en el texto. */
export function parseOcupante(piece: string) {
  const t = piece.replace(/^\s*(?:Y\s+)?(?:\d{1,2}[.)-]\s*)?(?:LA\s+PERSONA\s+DE|EL\s+MENOR(?:\s+DE\s+EDAD)?|LA\s+MENOR(?:\s+DE\s+EDAD)?|EL\s+SR\.?|LA\s+SRA\.?)?\s*:?\s*/i, '');
  const nm = t.match(new RegExp(`^(${NAME})\\s*(?=\\(|,|\\s+DE\\s+\\d|\\s+CON\\s|\\s+IDENTIFICAD|\\s+DNI|\\s+QUIEN|\\s+SIN\\s+DOC|$)`, 'i'));
  if (!nm || PLACEHOLDER.test(nm[1])) return null;
  const n = formatFullName(nm[1]);
  const edad = (t.match(/\(\s*(\d{1,3})\s*(?:A[ÑN]OS)?\s*\)/i) ?? t.match(/\bDE\s+(\d{1,3})\s+A[ÑN]OS/i))?.[1] ?? '';
  const dni = t.match(DNI_RE)?.[1] ?? (/SIN\s+DOCUMENTOS?/i.test(t) ? 'SIN DOCUMENTOS' : '');
  const med = medicalInfo(t);
  return {
    nombres: displayName(n.nombres, n.apellidos),
    edad,
    dni,
    centro_medico: med.centro?.v ?? '',
    medico: med.medico?.v ?? '',
    cmp: med.cmp?.v ?? '',
    diagnostico: med.diag?.v ?? '',
    traslado_por: med.traslado?.v ?? '',
  };
}
