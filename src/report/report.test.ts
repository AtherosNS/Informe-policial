import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { Packer } from 'docx';
import JSZip from 'jszip';
import { parseActaIntervencion } from '../parser/actaParser';
import { ACTA_FICTICIA_2_VEHICULOS } from '../../fixtures/actas';
import { defaultSettings, newCase, newUT } from '../store/defaults';
import { applyProposal, ensureUnits, assign } from '../store/apply';
import { utPath } from '../store/paths';
import { CaseData } from '../types';
import { buildReport } from './buildReport';
import { collectFields, computeNumbering, resolveReport, runsText, RBlock, levelLabel, toRoman } from './model';
import { buildDocument, resolvedBlocks } from '../docx/renderDocx';

const settings = defaultSettings();

function caseFromActa(): CaseData {
  let c: CaseData = { ...newCase(), acta_transcripcion: ACTA_FICTICIA_2_VEHICULOS };
  const r = parseActaIntervencion(ACTA_FICTICIA_2_VEHICULOS);
  c = ensureUnits({ ...c, propuestas: r.proposals }, r.detectedUTTypes);
  for (const p of r.proposals) {
    const res = applyProposal(c, p);
    if (typeof res !== 'string') c = res;
  }
  return c;
}

const resolve = (c: CaseData, markPending: boolean) => resolvedBlocks(c, settings, markPending);
const headings = (bs: RBlock[], level: number) => {
  const nums = computeNumbering(bs);
  return bs.map((b, i) => ({ b, i })).filter(x => x.b.k === 'heading' && x.b.level === level)
    .map(x => `${nums.get(String(x.i))} ${runsText((x.b as unknown as { runs: never[] }).runs)}`);
};
const allText = (bs: RBlock[]) => bs.map(b => {
  if (b.k === 'kvtable') return b.rows.map(r => `${r.label}: ${r.cells.map(c => runsText(c.runs)).join(' | ')}`).join('\n');
  if ('runs' in b) return runsText(b.runs);
  return '';
}).join('\n');

describe('generador de numeración', () => {
  it('formatos por nivel: I. A. 1. a. 1)', () => {
    expect([levelLabel(0, 4), levelLabel(1, 3), levelLabel(2, 2), levelLabel(3, 1), levelLabel(4, 5)]).toEqual(['IV.', 'C.', '2.', 'a.', '5)']);
    expect(toRoman(8)).toBe('VIII');
  });

  it('los ocho puntos principales van de I a VIII', () => {
    const bs = resolve(caseFromActa(), true);
    expect(headings(bs, 0).map(h => h.split(' ')[0])).toEqual(['I.', 'II.', 'III.', 'IV.', 'V.', 'VI.', 'VII.', 'VIII.']);
  });

  it('la tabla de Situación numera sus filas 1..8 y reinicia tras cada título', () => {
    const bs = resolve(caseFromActa(), true);
    const nums = computeNumbering(bs);
    const t = bs.findIndex(b => b.k === 'kvtable' && b.variant === 'situacion');
    expect([0, 7].map(j => nums.get(`${t}:${j}`))).toEqual(['1.', '8.']);
    const ante = bs.findIndex(b => b.k === 'heading' && runsText(b.runs) === 'ANTECEDENTES');
    expect(nums.get(String(ante))).toBe('B.');
    expect(nums.get(String(ante + 1))).toBe('1.');
  });

  it('agregar una 3.ª UT (vehículo) y un peatón regenera la numeración y los bloques repetidos', () => {
    let c = caseFromActa();
    c = { ...c, unidades: [...c.unidades, newUT(3, 'vehiculo'), newUT(4, 'peaton')] };
    const bs = resolve(c, true);
    const iii = headings(bs, 1).filter(h => /\(UT-\d\)$/.test(h));
    expect(iii).toEqual([
      'A. AUTOMÓVIL DE PLACA DE RODAJE N° T4B-582 (UT-1)',
      'B. CAMIONETA RURAL DE PLACA DE RODAJE N° T2C-791 (UT-2)',
      'C. {{CARROCERIA_UT3}} DE PLACA DE RODAJE N° {{PLACA_UT3}} (UT-3)',
      'D. PEATÓN {{PEATON_UT4}} (UT-4)',
    ]);
    const iv = headings(bs, 1).filter(h => /^[A-Z]\. (CONDUCTOR|PEATÓN UT|EFECTIVO)/.test(h));
    expect(iv).toEqual(['A. CONDUCTOR UT1 (AUTOMÓVIL)', 'B. CONDUCTOR UT2 (CAMIONETA RURAL)', 'C. CONDUCTOR UT3 ({{CARROCERIA_UT3}})', 'D. PEATÓN UT4', 'E. EFECTIVO POLICIAL INTERVINIENTE']);
    const infr = headings(bs, 2).filter(h => /UNIDAD DE TRÁNSITO/.test(h));
    expect(infr.map(h => h.slice(0, 2))).toEqual(['1.', '2.', '3.', '4.']);
    // Sin peatón no aparecen bloques de peatón
    expect(allText(resolve(caseFromActa(), true))).not.toMatch(/PEATÓN/);
  });

  it('peatón fallecido activa necropsia y levantamiento de cadáver', () => {
    let c = caseFromActa();
    const p = { ...newUT(3, 'peaton'), fallecido: true };
    c = { ...c, unidades: [...c.unidades, p] };
    const txt = allText(resolve(c, true));
    expect(txt).toMatch(/Acta de levantamiento de cadáver/);
    expect(txt).toMatch(/Certificado de necropsia/);
    expect(txt).toMatch(/Declaración del familiar/);
  });
});

describe('contenido del informe', () => {
  it('la clase de accidente nunca se rellena sola', () => {
    const c = caseFromActa();
    expect(c.clase_accidente).toBe('');
    expect(allText(resolve(c, true))).toContain('{{CLASE_ACCIDENTE}}');
  });

  it('un dato digitado una vez aparece en todos los puntos (Asunto, II, III, IV, V, VI)', () => {
    let c = caseFromActa();
    c = assign(c, utPath(c.unidades[0].id, 'categoria'), 'M1', 'manual');
    const bs = resolve(c, true);
    const secs = new Set(bs.filter(b => allText([b]).includes('T4B-582')).map(b => b.section));
    expect([...secs]).toEqual(expect.arrayContaining(['ENC', 'II', 'III', 'V', 'VI']));
    const iv = bs.filter(b => b.section === 'IV' && allText([b]).includes('Carlos Andrés RAMOS DIAZ'));
    expect(iv.length).toBeGreaterThan(0);
    expect(bs.filter(b => b.section === 'ENC' && allText([b]).includes('vehículo M1 de placa de rodaje T4B-582')).length).toBe(1);
  });

  it('con "dejar pendientes marcados" los vacíos salen como {{CAMPO}} resaltados', () => {
    const bs = resolve(caseFromActa(), true);
    const pend = bs.flatMap(b => ('runs' in b ? b.runs : b.k === 'kvtable' ? b.rows.flatMap(r => r.cells.flatMap(c => c.runs)) : [])).filter(r => r.pending);
    expect(pend.length).toBeGreaterThan(20);
    expect(pend.every(r => /^\{\{[A-Z0-9_]+\}\}$/.test(r.text))).toBe(true);
    expect(pend.map(r => r.text)).toEqual(expect.arrayContaining(['{{SOAT_NRO_UT1}}', '{{FACTOR_DETERMINANTE}}', '{{MOTOR_UT2}}']));
  });

  it('sin marcar pendientes no queda rastro: ni {{ }}, ni undefined/null, ni puntuación huérfana ni párrafos vacíos', () => {
    const c = caseFromActa();
    const bs = resolve(c, false);
    const txt = allText(bs);
    expect(txt).not.toMatch(/\{\{|\}\}|undefined|null|NaN/);
    expect(txt).not.toMatch(/ ,| \.|,,|,\.|\(\)|: \.|N° \./);
    for (const b of bs) if ('runs' in b) expect(runsText(b.runs).trim()).not.toBe('');
    expect(txt).toContain('Marca TOYOTA, modelo YARIS, carrocería AUTOMÓVIL, color BLANCO, de placa de rodaje N° T4B-582.');
    expect(txt).toContain('Que, el accidente de tránsito se produjo, en LA INTERSECCIÓN'.replace(', en', ', en'));
    expect(txt).not.toMatch(/Examen toxicológico/); // título sin contenido se omite
    expect(txt).toMatch(/Carlos Andrés RAMOS DIAZ \(34\), con DNI N° 44556677\./);
  });

  it('los bloques marcados "no aplica" se ocultan y la numeración sigue correcta', () => {
    let c = caseFromActa();
    c = { ...c, ocultos: ['factor_predominante'] };
    const bs = resolve(c, true);
    const vi = headings(bs, 2).filter(h => /FACTOR/.test(h));
    expect(vi).toEqual(['1. FACTOR DETERMINANTE', '2. FACTOR CONTRIBUTIVO']);
  });

  it('lista de pendientes por sección', () => {
    const c = caseFromActa();
    const hidden = new Set<string>();
    const fields = collectFields(buildReport(c, settings), hidden);
    const pend = fields.filter(f => !f.filled && !f.optional);
    expect(pend.some(f => f.marker === 'CLASE_ACCIDENTE' && f.section === 'ENC')).toBe(true);
    expect(fields.find(f => f.marker === 'PLACA_UT1')?.filled).toBe(true);
    expect(new Set(fields.map(f => f.path)).size).toBe(fields.length);
  });

  it('campos personalizados: en una sección y como marcador {{CAMPO}}', () => {
    let c = caseFromActa();
    c = {
      ...c,
      observaciones: 'Ver además {{CAMPO_1}}.',
      campos_personalizados: [
        { id: 'a', etiqueta: 'Cámara de videovigilancia', valor: 'Municipal N° 12', ubicacion: 'seccion', ancla: 'V.A', modo: 'linea', marcador: '' },
        { id: 'b', etiqueta: 'Referencia', valor: '', ubicacion: 'marcador', ancla: '', modo: 'linea', marcador: 'CAMPO_1' },
      ],
    };
    expect(allText(resolve(c, true))).toContain('Cámara de videovigilancia: Municipal N° 12');
    expect(allText(resolve(c, true))).toContain('Ver además {{CAMPO_1}}.');
    expect(allText(resolve(c, false))).toContain('Ver además.');
  });
});

describe('exportación .docx', () => {
  it('genera un documento con formato de la plantilla', async () => {
    const c = { ...caseFromActa(), n_informe: '123', anio: '2025' };
    const buf = await Packer.toBuffer(buildDocument(c, settings));
    if (process.env.DOCX_OUT) writeFileSync(process.env.DOCX_OUT, buf);
    const zip = await JSZip.loadAsync(buf);
    const doc = await zip.file('word/document.xml')!.async('string');
    const num = await zip.file('word/numbering.xml')!.async('string');
    const styles = await zip.file('word/styles.xml')!.async('string');
    expect(doc).toContain('w:w="11906"');
    expect(doc).toMatch(/w:top="1985"[^>]*w:right="1134"|w:right="1134"[^>]*w:top="1985"/);
    expect(doc).toContain('<w:titlePg');
    expect(doc).toContain('w:highlight w:val="yellow"');
    expect(doc).not.toMatch(/undefined|>null</);
    expect(num).toContain('w:val="upperRoman"');
    expect(num).toContain('w:val="upperLetter"');
    expect(num).toContain('w:val="lowerLetter"');
    expect(num).toContain('%5)');
    expect(styles).toContain('Arial');
    expect(styles).toContain('es-PE');
    expect(Object.keys(zip.files).some(f => /^word\/media\//.test(f))).toBe(true); // escudo
  });

  it('sin pendientes marcados no exporta {{ }}', async () => {
    const c = { ...caseFromActa(), dejar_pendientes_marcados: false };
    const zip = await JSZip.loadAsync(await Packer.toBuffer(buildDocument(c, settings)));
    const doc = await zip.file('word/document.xml')!.async('string');
    expect(doc).not.toContain('{{');
    expect(doc).not.toContain('w:highlight');
  });
});

it('resolveReport no se rompe con un caso vacío', () => {
  const bs = resolveReport(buildReport(newCase(), settings), { markPending: false, hidden: new Set() });
  expect(allText(bs)).not.toMatch(/undefined|null/);
});
