import { describe, it, expect } from 'vitest';
import { parseActaIntervencion } from './actaParser';
import { ACTA_FICTICIA_2_VEHICULOS, ACTA_FICTICIA_3_UT_PEATON } from '../../fixtures/actas';
import { ParseResult } from './actaParser';

const val = (r: ParseResult, scope: string, key: string, utIndex?: number) =>
  r.proposals.find(p => p.target.scope === scope && (p.target as { key?: string }).key === key && (utIndex === undefined || (p.target as { utIndex?: number }).utIndex === utIndex));

describe('parser del acta – 2 vehículos', () => {
  const r = parseActaIntervencion(ACTA_FICTICIA_2_VEHICULOS);

  it('detecta 2 UT de tipo vehículo con confianza alta', () => {
    expect(r.detectedUTCount).toBe(2);
    expect(r.detectedUTTypes).toEqual(['vehiculo', 'vehiculo']);
    expect(r.utCountConfidence).toBe('alta');
  });

  it('propone fecha/hora de INTERVENCIÓN (no de accidente) y término', () => {
    expect(val(r, 'caso', 'hora_intervencion')?.value).toBe('22:15');
    expect(val(r, 'caso', 'fecha_intervencion')?.value).toBe('08AGO2025');
    expect(val(r, 'caso', 'hora_termino_acta')?.value).toBe('23:45');
    expect(r.proposals.some(p => (p.target as { key?: string }).key === 'hora_accidente')).toBe(false);
  });

  it('propone lugar y jurisdicción', () => {
    expect(val(r, 'caso', 'lugar')?.value).toBe('LA INTERSECCIÓN DE LA AV. LOS ALAMOS CON LA AV. LAS GARDENIAS, DISTRITO DE LA ESPERANZA');
    expect(val(r, 'caso', 'jurisdiccion')?.value).toBe('COMISARÍA PNP BELLAVISTA');
  });

  it('extrae vehículo y conductor de la UT1', () => {
    expect(val(r, 'ut', 'placa', 0)?.value).toBe('T4B-582');
    expect(val(r, 'ut', 'marca', 0)?.value).toBe('TOYOTA');
    expect(val(r, 'ut', 'modelo', 0)?.value).toBe('YARIS');
    expect(val(r, 'ut', 'color', 0)?.value).toBe('BLANCO');
    expect(val(r, 'ut', 'carroceria', 0)?.value).toBe('AUTOMÓVIL');
    expect(val(r, 'ut', 'nombres', 0)?.value).toBe('Carlos Andrés');
    expect(val(r, 'ut', 'apellidos', 0)?.value).toBe('RAMOS DIAZ');
    expect(val(r, 'ut', 'edad', 0)?.value).toBe('34');
    expect(val(r, 'ut', 'dni', 0)?.value).toBe('44556677');
    expect(val(r, 'ut', 'sentido_circulacion_acta', 0)?.value).toBe('SUR A NORTE');
    expect(val(r, 'ut', 'sentido_circulacion_acta', 0)?.confidence).toBe('media');
    expect(val(r, 'ut', 'version_acta', 0)?.value).toMatch(/^CIRCULABA DE MANERA NORMAL/);
  });

  it('extrae la UT2 sin confundirla con "OCUPANTES UT1" / "DAÑOS UT1"', () => {
    expect(val(r, 'ut', 'placa', 1)?.value).toBe('T2C-791');
    expect(val(r, 'ut', 'carroceria', 1)?.value).toBe('CAMIONETA RURAL');
    expect(val(r, 'ut', 'color', 1)?.value).toBe('GRIS METÁLICO');
    expect(val(r, 'ut', 'nombres', 1)?.value).toBe('Jorge Luis');
    expect(val(r, 'ut', 'dni', 1)?.value).toBe('18223344');
    expect(val(r, 'ut', 'domicilio', 1)?.value).toBe('JR. LIBERTAD 450, LA ESPERANZA');
  });

  it('asigna daños preliminares a cada UT', () => {
    expect(val(r, 'ut', 'danos_preliminares_acta', 0)?.value).toMatch(/^PRESENTA DEFORMACIÓN/);
    expect(val(r, 'ut', 'danos_preliminares_acta', 1)?.value).toMatch(/^ABOLLADURA/);
  });

  it('extrae ocupantes con atención médica, sin inventar datos', () => {
    const ocs = r.proposals.filter(p => p.target.scope === 'ocupante');
    expect(ocs).toHaveLength(2);
    const o1 = JSON.parse(ocs[0].value);
    expect(o1).toMatchObject({
      nombres: 'María Elena CASTRO ROJAS', edad: '30', dni: '70889911',
      centro_medico: 'CLÍNICA SAN GABRIEL DEL NORTE', medico: 'LUIS MENDOZA PAREDES', cmp: '38450',
      diagnostico: 'POLICONTUSO, TEC LEVE', traslado_por: 'SAMU',
    });
    const o2 = JSON.parse(ocs[1].value);
    expect(o2).toMatchObject({ nombres: 'José Luis CASTRO ROJAS', edad: '12', dni: 'SIN DOCUMENTOS', centro_medico: '', traslado_por: '' });
    expect(r.hasMinors).toBe(true);
  });

  it('guarda el fragmento de origen y su posición', () => {
    const p = val(r, 'ut', 'placa', 0)!;
    expect(r.text.slice(p.start, p.end)).toContain('T4B-582');
    expect(p.snippet).toContain('PLACA DE RODAJE T4B-582');
  });

  it('propone documentos recibidos', () => {
    const docs = r.proposals.filter(p => p.target.scope === 'lista').map(p => p.value);
    expect(docs.some(d => /^Licencia de conducir N° Q44556677/i.test(d))).toBe(true);
    expect(docs.some(d => /identificación vehicular/i.test(d))).toBe(true);
    expect(docs.some(d => /SOAT/.test(d))).toBe(true);
  });

  it('da pistas NO vinculantes (incluye "ENVISTE" mal escrito)', () => {
    expect(r.accidentTypeHints).toContain('Choque');
    expect(r.proposals.some(p => (p.target as { key?: string }).key === 'clase_accidente')).toBe(false);
  });

  it('propone el personal PNP y la unidad móvil', () => {
    expect(val(r, 'caso', 'efectivo_policial.generales')?.value).toBe('S2 PNP CHAVEZ ALVARADO MARCO');
    expect(val(r, 'caso', 'efectivo_policial.observaciones')?.value).toBe('En compañía del S3 PNP QUIROZ DIAZ CESAR, a bordo de la UU.MM. PL-21045.');
  });
});

describe('parser del acta – 3 UT con peatón (UT en línea, mes SET, daños agrupados)', () => {
  const r = parseActaIntervencion(ACTA_FICTICIA_3_UT_PEATON);

  it('detecta UT en el mismo párrafo y sus tipos', () => {
    expect(r.detectedUTCount).toBe(3);
    expect(r.detectedUTTypes).toEqual(['vehiculo', 'motocicleta_menor', 'peaton']);
  });

  it('interpreta septiembre como SET', () => {
    expect(val(r, 'caso', 'fecha_intervencion')?.value).toBe('15SET2025');
  });

  it('extrae la placa de mototaxi y al peatón', () => {
    expect(val(r, 'ut', 'placa', 1)?.value).toBe('5521-3T');
    expect(val(r, 'ut', 'nombres', 2)?.value).toBe('Pedro Pablo');
    expect(val(r, 'ut', 'apellidos', 2)?.value).toBe('VALDERRAMA CHAVEZ');
    expect(val(r, 'ut', 'dni', 2)?.value).toBe('09871234');
    expect(val(r, 'ut', 'lesiones_cmp', 2)?.value).toBe('51234');
  });

  it('reparte "DAÑOS MATERIALES: UT1: … UT2: …" por unidad', () => {
    expect(val(r, 'ut', 'danos_preliminares_acta', 0)?.value).toBe('PARABRISAS TRIZADO, PARACHOQUE DELANTERO ROTO.');
    expect(val(r, 'ut', 'danos_preliminares_acta', 1)?.value).toBe('EJE DOBLADO, TOLDO ROTO.');
  });

  it('detecta fallecido y propone activar necropsia en la UT del peatón', () => {
    expect(r.hasDeceased).toBe(true);
    const f = r.proposals.find(p => p.target.scope === 'flag_fallecido');
    expect(f && 'utIndex' in f.target ? f.target.utIndex : -1).toBe(2);
  });

  it('pistas: atropello y choque', () => {
    expect(r.accidentTypeHints).toEqual(expect.arrayContaining(['Atropello', 'Choque']));
  });
});

describe('parser del acta – robustez', () => {
  it('no propone datos con XXXX ni inventa UT', () => {
    const r = parseActaIntervencion('SIENDO LAS 10:00 HORAS DEL DÍA 01ENE2026 SE INTERVINO A XXXXX XXXXX CON DNI N° XXXXXXXX.');
    expect(r.detectedUTCount).toBe(0);
    expect(r.utCountConfidence).toBeNull();
    expect(r.proposals.some(p => /X{3}/.test(p.value))).toBe(false);
  });

  it('marca candidatos cuando hay varios lugares', () => {
    const r = parseActaIntervencion('NOS CONSTITUIMOS A LA AV. AMÉRICA SUR CDRA. 5. LUEGO A LA ALTURA DE LA CALLE LOS ROBLES 120.');
    const p = r.proposals.find(x => (x.target as { key?: string }).key === 'lugar');
    expect(p?.candidates?.length).toBe(2);
    expect(p?.confidence).toBe('media');
  });

  it('texto vacío no rompe', () => {
    const r = parseActaIntervencion('');
    expect(r.proposals).toEqual([]);
  });
});
