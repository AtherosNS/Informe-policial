// ─────────────────────────────────────────────────────────────────────────────
// Arma el informe completo a partir del caso, replicando la estructura de
// Plantilla_Informe_Policial_SIAT.docx. Los bloques por UT se repiten según la
// cantidad y tipo de unidades. Nunca inventa datos: lo vacío queda como campo.
// ─────────────────────────────────────────────────────────────────────────────
import { CaseData, Settings, UnidadTransito } from '../types';
import { casePath, customPath, getByPath, ocPath, testigoPath, utPath, viaPath } from '../store/paths';
import { displayName } from '../utils/nameUtils';
import {
  Block, BulletBlock, FieldSeg, GroupSeg, HeadingBlock, ItemBlock, ParaBlock, SectionId, Seg, TextSeg,
} from './model';
import { ANCHORS } from './anchors';

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export const unidadesTexto = (c: CaseData) => {
  const l = c.unidades.map(u => `la UT-${u.numero}`);
  return l.length <= 1 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`;
};

export function buildReport(c: CaseData, s: Settings): Block[] {
  const blocks: Block[] = [];
  let sec: SectionId = 'ENC';

  // ── constructores de segmentos ──
  const T = (text: string, o: Partial<TextSeg> = {}): TextSeg => ({ k: 't', text, ...o });
  const G = (...segs: Seg[]): GroupSeg => ({ k: 'g', segs });
  const F = (path: string, marker: string, label: string, o: Partial<FieldSeg> = {}): FieldSeg => ({
    k: 'f', path, marker, label, value: str(getByPath(c, path)), ...o,
  });
  const CF = (key: string, marker: string, label: string, o: Partial<FieldSeg> = {}) => F(casePath(key), marker, label, o);
  const UF = (u: UnidadTransito, key: string, marker: string, label: string, o: Partial<FieldSeg> = {}) =>
    F(utPath(u.id, key), `${marker}_UT${u.numero}`, `UT-${u.numero}: ${label}`, o);
  /** Nombre completo "Nombres APELLIDOS" como un solo campo. */
  const NAME = (u: UnidadTransito, marker = 'CONDUCTOR', o: Partial<FieldSeg> = {}): FieldSeg => ({
    k: 'f', path: utPath(u.id, 'nombres'), marker: `${marker}_UT${u.numero}`,
    label: `UT-${u.numero}: ${u.tipo === 'peaton' ? 'nombre del peatón' : 'nombre del conductor'}`,
    value: displayName(u.nombres, u.apellidos), ...o,
  });

  /** Texto libre con marcadores {{CAMPO}} de campos personalizados y {{UNIDADES}}. */
  const rich = (text: string): Seg[] => {
    const out: Seg[] = [];
    let last = 0;
    for (const m of text.matchAll(/\{\{([A-Z0-9_]+)\}\}/g)) {
      if (m.index! > last) out.push(T(text.slice(last, m.index!)));
      const name = m[1];
      const cf = c.campos_personalizados.find(f => f.ubicacion === 'marcador' && f.marcador === name);
      if (name === 'UNIDADES') out.push(T(unidadesTexto(c)));
      else if (name === 'VIA_CONFIGURACION') out.push(CF('via_configuracion', 'VIA_CONFIGURACION', 'Configuración de la vía'));
      else if (cf) out.push(F(customPath(cf.id), cf.marcador, `Campo personalizado: ${cf.etiqueta}`));
      else out.push(T(m[0]));
      last = m.index! + m[0].length;
    }
    if (last < text.length) out.push(T(text.slice(last)));
    return out;
  };

  // ── constructores de bloques ──
  type NoSection<B> = B extends unknown ? Omit<B, 'section'> : never;
  const push = <B extends Block>(b: NoSection<B>) => { blocks.push({ ...b, section: sec } as Block); };
  const H = (level: number, segs: Seg[] | string, o: Partial<HeadingBlock> = {}) =>
    push<HeadingBlock>({ k: 'heading', level, segs: typeof segs === 'string' ? [T(segs)] : segs, ...o });
  const I = (level: number, segs: Seg[], o: Partial<ItemBlock> = {}) => push<ItemBlock>({ k: 'item', level, segs, ...o });
  const P = (depth: number, segs: Seg[], o: Partial<ParaBlock> = {}) => push<ParaBlock>({ k: 'para', depth, segs, ...o });
  const B = (level: number, segs: Seg[], o: Partial<BulletBlock> = {}) => push<BulletBlock>({ k: 'bullet', level, segs, ...o });
  /** Texto libre: un párrafo por línea; si está vacío, un único campo pendiente. */
  const FREE = (depth: number, path: string, marker: string, label: string, o: { prefix?: Seg[]; suffix?: Seg[]; hideKey?: string; optional?: boolean } = {}) => {
    const value = str(getByPath(c, path));
    const lines = value.split(/\n+/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) {
      P(depth, [...(o.prefix ?? []), F(path, marker, label, { free: true, optional: o.optional }), ...(o.suffix ?? [])], { hideKey: o.hideKey });
      return;
    }
    lines.forEach((line, i) => {
      const segs: Seg[] = [{ k: 'f', path, marker, label, value: line, free: true } as FieldSeg];
      // Los marcadores dentro del texto se expanden; el campo conserva su ruta para la edición.
      const expanded = /\{\{[A-Z0-9_]+\}\}/.test(line) ? rich(line) : segs;
      P(depth, [...(i === 0 ? o.prefix ?? [] : []), ...expanded, ...(i === lines.length - 1 ? o.suffix ?? [] : [])],
        { hideKey: o.hideKey, requiredPaths: expanded === segs ? undefined : [] });
    });
  };
  /** Campos personalizados anclados a esta ubicación. */
  const anchor = (id: string) => {
    const a = ANCHORS.find(x => x.id === id)!;
    c.campos_personalizados
      .filter(f => f.ubicacion === 'seccion' && f.ancla === id)
      .forEach(f => {
        const fs = F(customPath(f.id), f.marcador || 'CAMPO', `Campo personalizado: ${f.etiqueta}`, { free: true });
        if (f.modo === 'titulo' && a.headingLevel !== null) {
          H(a.headingLevel, [T(f.etiqueta.toLocaleUpperCase('es-PE'))]);
          P(a.headingLevel + 1 > 4 ? 4 : a.headingLevel + 1, [fs]);
        } else {
          P(a.depth, [T(`${f.etiqueta}: `, { bold: true }), fs]);
        }
      });
  };

  const vehiculos = c.unidades.filter(u => u.tipo === 'vehiculo' || u.tipo === 'motocicleta_menor');
  const hideU = (u: UnidadTransito, key: string) => `${u.id}:${key}`;

  // ══ ENCABEZADO ════════════════════════════════════════════════════════════
  P(0, [T(s.titulo_seccion, { bold: true, underline: true })], { align: 'center', before: 120, after: 0 });
  P(0, [
    T('INFORME POLICIAL N.º ', { bold: true, underline: true }),
    CF('n_informe', 'N_INFORME', 'N.º de informe', { bold: true, underline: true }),
    T('-', { bold: true, underline: true }),
    CF('anio', 'ANIO', 'Año del informe', { bold: true, underline: true }),
    T(`-${s.sufijo_informe}`, { bold: true, underline: true }),
  ], { align: 'center', after: 200 });

  // Asunto
  const partes: Seg[] = [];
  c.unidades.forEach((u, i) => {
    const sep = i === 0 ? '' : i === c.unidades.length - 1 ? ' y ' : ', ';
    if (u.tipo === 'peaton') partes.push(T(`${sep}${i === 0 ? 'del' : 'el'} peatón`), G(T(' '), NAME(u, 'PEATON')));
    else if (u.tipo === 'otro') partes.push(T(`${sep}${i === 0 ? 'de ' : ''}`), UF(u, 'descripcion', 'DESCRIPCION', 'descripción', { fallback: 'otro participante' }));
    else partes.push(
      T(`${sep}${i === 0 ? 'del' : 'el'} vehículo`),
      G(T(' '), UF(u, 'categoria', 'CATEGORIA', 'categoría')),
      G(T(' de placa de rodaje '), UF(u, 'placa', 'PLACA', 'placa')),
      G(T(' conducido por '), NAME(u)),
    );
  });
  if (!c.unidades.length) partes.push(F('c.unidades', 'UNIDADES', 'Unidades participantes (agregue al menos una)'));
  const asunto: ParaBlock = {
    k: 'para', depth: 0, section: 'ENC', align: 'both', after: 40,
    segs: [
      T('Resultado de la investigación realizada en torno al accidente de tránsito'),
      G(T(' '), CF('clase_accidente', 'CLASE_ACCIDENTE', 'Clase de accidente (manual)')),
      T(', con participación '), ...partes,
      T('; hecho ocurrido'), G(T(' el '), CF('fecha_accidente', 'FECHA_ACCIDENTE', 'Fecha del accidente')),
      G(T(' a horas '), CF('hora_accidente', 'HORA_ACCIDENTE', 'Hora del accidente'), T(' aprox.')),
      G(T(', en '), CF('lugar', 'LUGAR', 'Lugar del hecho')),
      G(T(', jurisdicción de la '), CF('jurisdiccion', 'JURISDICCION', 'Jurisdicción policial')),
      T('.'),
    ],
  };
  const comp1: ParaBlock = { k: 'para', depth: 0, section: 'ENC', after: 40, segs: [CF('fiscal', 'FISCAL', 'Fiscal competente'), T('.')] };
  const comp2: ParaBlock = { k: 'para', depth: 0, section: 'ENC', after: 40, segs: [CF('cargo_fiscal', 'CARGO_FISCAL', 'Cargo / fiscalía'), T('.')] };
  push({ k: 'kvtable', variant: 'asunto', rows: [
    { label: 'Asunto', numbered: false, cells: [asunto] },
    { label: 'Competencia', numbered: false, cells: [comp1, comp2] },
  ] });
  push({ k: 'rule' });

  // ══ I. TRANSCRIPCIÓN DEL ACTA ═════════════════════════════════════════════
  sec = 'I';
  H(0, 'TRANSCRIPCIÓN DEL ACTA DE INTERVENCIÓN POLICIAL');
  FREE(0, casePath('acta_transcripcion'), 'ACTA_TRANSCRIPCION', 'Transcripción del acta');
  anchor('I');

  // ══ II. DATOS DE LA INTERVENCIÓN ═════════════════════════════════════════
  sec = 'II';
  H(0, 'DATOS DE LA INTERVENCIÓN');
  H(1, 'SITUACIÓN');
  const cell = (segs: Seg[], o: Partial<ParaBlock> = {}): ParaBlock => ({ k: 'para', depth: 0, section: 'II', align: 'left', after: 40, segs, ...o });
  const utCells: ParaBlock[] = [];
  c.unidades.forEach(u => {
    utCells.push(cell([T(`UNIDAD N° ${u.numero}`, { bold: true, underline: true })]));
    if (u.tipo === 'peaton') {
      utCells.push(cell([T('Peatón '), NAME(u, 'PEATON'), G(T(' ('), UF(u, 'edad', 'EDAD', 'edad'), T(')')), T('.')]));
    } else if (u.tipo === 'otro') {
      utCells.push(cell([UF(u, 'descripcion', 'DESCRIPCION', 'descripción'), T('.')]));
    } else {
      utCells.push(cell([
        G(T('Categoría '), UF(u, 'categoria', 'CATEGORIA', 'categoría')),
        G(T(' ('), UF(u, 'carroceria', 'CARROCERIA', 'carrocería'), T(')')),
        G(T(' de placa de rodaje N° '), UF(u, 'placa', 'PLACA', 'placa')),
        G(T(', conducida por '), NAME(u)), T('.'),
      ]));
    }
    utCells.push(cell([T('Situación: '), UF(u, 'situacion', 'SITUACION', 'situación')]));
    utCells.push(cell([T('Consecuencia: '), UF(u, 'consecuencia_ut', 'CONSECUENCIA', 'consecuencia')]));
  });
  if (!c.unidades.length) utCells.push(cell([F('c.unidades', 'UNIDADES', 'Unidades participantes (agregue al menos una)')]));
  push({ k: 'kvtable', variant: 'situacion', rows: [
    { label: 'Clase de accidente', numbered: true, cells: [cell([CF('clase_accidente', 'CLASE_ACCIDENTE', 'Clase de accidente (manual)')])] },
    { label: 'Consecuencia', numbered: true, cells: [cell([CF('consecuencia', 'CONSECUENCIA', 'Consecuencia')])] },
    { label: 'Lugar y jurisdicción policial', numbered: true, cells: [cell([CF('lugar', 'LUGAR', 'Lugar del hecho'), G(T(', jurisdicción de la '), CF('jurisdiccion', 'JURISDICCION', 'Jurisdicción policial')), T('.')])] },
    { label: 'Fecha y hora del accidente', numbered: true, cells: [cell([CF('fecha_accidente', 'FECHA_ACCIDENTE', 'Fecha del accidente'), G(T(' a horas '), CF('hora_accidente', 'HORA_ACCIDENTE', 'Hora del accidente')), T('.')])] },
    { label: 'Fecha y hora de comunicación', numbered: true, cells: [cell([CF('fecha_comunicacion', 'FECHA_COMUNICACION', 'Fecha de comunicación'), G(T(' a horas '), CF('hora_comunicacion', 'HORA_COMUNICACION', 'Hora de comunicación')), T(' aprox.')])] },
    { label: 'Fecha y hora de intervención', numbered: true, cells: [cell([CF('fecha_intervencion', 'FECHA_INTERVENCION', 'Fecha de intervención'), G(T(' a horas '), CF('hora_intervencion', 'HORA_INTERVENCION', 'Hora de intervención')), T(' aprox.')])] },
    { label: 'Unidades participantes', numbered: true, cells: utCells },
    { label: 'Clase de vía y zona', numbered: true, cells: [cell([CF('clase_via', 'CLASE_VIA', 'Clase de vía'), G(T(', '), CF('zona', 'ZONA', 'Zona')), T('.')])] },
  ] });
  anchor('II.A');

  H(1, 'ANTECEDENTES');
  I(2, [T('Acta de intervención policial de fecha '), CF('fecha_intervencion', 'FECHA_INTERVENCION', 'Fecha de intervención'), T('.')]);
  I(2, [CF('oficio_fiscal', 'OFICIO_FISCAL', 'Oficio / disposición fiscal', { free: true })]);
  c.antecedentes_extra.forEach(a => a.trim() && I(2, rich(a), { requiredPaths: [] }));
  anchor('II.B');

  H(1, 'DILIGENCIAS EFECTUADAS');
  I(2, rich(c.textos_fijos.diligencia_itp), { requiredPaths: [] });
  if (c.diligencias_extra.some(d => d.trim())) c.diligencias_extra.forEach(d => d.trim() && I(2, rich(d), { requiredPaths: [] }));
  else I(2, [F('c.diligencias_extra', 'DILIGENCIA', 'Diligencias adicionales efectuadas', { optional: true })]);
  anchor('II.C');

  H(1, 'DOCUMENTOS RECIBIDOS');
  if (c.documentos_recibidos.some(d => d.trim())) c.documentos_recibidos.forEach(d => d.trim() && I(2, rich(d), { requiredPaths: [] }));
  else I(2, [F('c.documentos_recibidos', 'DOCUMENTO_RECIBIDO', 'Documentos recibidos')]);
  anchor('II.D');

  // ══ III. DE LAS UNIDADES DE TRÁNSITO ═════════════════════════════════════
  sec = 'III';
  H(0, 'DE LAS UNIDADES DE TRÁNSITO');
  c.unidades.forEach(u => {
    const n = u.numero;
    if (u.tipo === 'peaton') {
      H(1, [T('PEATÓN '), NAME(u, 'PEATON', { upper: true }), T(` (UT-${n})`)]);
      H(2, 'Generales de Ley');
      P(2, generales(u));
      H(2, 'Sentido de desplazamiento', { hideKey: hideU(u, 'peaton_sentido') });
      FREE(2, utPath(u.id, 'peaton_sentido'), `SENTIDO_PEATON_UT${n}`, `UT-${n}: sentido de desplazamiento del peatón`);
      H(2, 'Actividad en el lugar', { hideKey: hideU(u, 'peaton_actividad') });
      FREE(2, utPath(u.id, 'peaton_actividad'), `ACTIVIDAD_PEATON_UT${n}`, `UT-${n}: actividad del peatón en el lugar`);
      H(2, 'Observaciones', { hideKey: hideU(u, 'peaton_observaciones') });
      FREE(2, utPath(u.id, 'peaton_observaciones'), `OBS_PEATON_UT${n}`, `UT-${n}: observaciones (peatón)`, { optional: true });
      return;
    }
    if (u.tipo === 'otro') {
      H(1, [UF(u, 'descripcion', 'DESCRIPCION', 'descripción', { upper: true, fallback: 'OTRO PARTICIPANTE' }), T(` (UT-${n})`)]);
      H(2, 'Descripción');
      FREE(2, utPath(u.id, 'descripcion'), `DESCRIPCION_UT${n}`, `UT-${n}: descripción`);
      H(2, 'Observaciones', { hideKey: hideU(u, 'observaciones_otro') });
      FREE(2, utPath(u.id, 'observaciones_otro'), `OBSERVACIONES_UT${n}`, `UT-${n}: observaciones`, { optional: true });
      return;
    }
    H(1, [
      UF(u, 'carroceria', 'CARROCERIA', 'carrocería', { upper: true, fallback: 'VEHÍCULO' }),
      G(T(' DE PLACA DE RODAJE N° '), UF(u, 'placa', 'PLACA', 'placa')),
      T(` (UT-${n})`),
    ]);
    H(2, 'Características');
    P(2, [
      G(T('Categoría '), UF(u, 'categoria', 'CATEGORIA', 'categoría')),
      G(T(', marca '), UF(u, 'marca', 'MARCA', 'marca')),
      G(T(', modelo '), UF(u, 'modelo', 'MODELO', 'modelo')),
      G(T(', carrocería '), UF(u, 'carroceria', 'CARROCERIA', 'carrocería')),
      G(T(', color '), UF(u, 'color', 'COLOR', 'color')),
      G(T(', de placa de rodaje N° '), UF(u, 'placa', 'PLACA', 'placa')),
      G(T(', motor N° '), UF(u, 'motor', 'MOTOR', 'N.º de motor')),
      G(T(', con VIN N° '), UF(u, 'vin', 'VIN', 'VIN')),
      T('.'),
    ]);
    H(2, 'Medidas', { hideKey: hideU(u, 'medidas') });
    P(2, [T('Datos obtenidos de la tarjeta de propiedad vehicular:')], { keepNext: true, intro: true });
    I(3, [T('Longitud: ', { bold: true }), UF(u, 'longitud', 'LONGITUD', 'longitud (m)'), T(' metros.')]);
    I(3, [T('Altura: ', { bold: true }), UF(u, 'altura', 'ALTURA', 'altura (m)'), T(' metros.')]);
    I(3, [T('Ancho: ', { bold: true }), UF(u, 'ancho', 'ANCHO', 'ancho (m)'), T(' metros.')]);
    H(2, 'Sentido de circulación');
    P(2, [
      T(`La UT-${n} instantes previos al accidente, era desplazada por su conductor`),
      G(T(' por '), UF(u, 'via_circulacion', 'VIA', 'vía de circulación')),
      G(T(' en sentido de '), UF(u, 'sentido_circulacion_definitivo', 'SENTIDO', 'sentido de circulación (definitivo)')),
      T('.'),
    ], { requiredPaths: [utPath(u.id, 'via_circulacion'), utPath(u.id, 'sentido_circulacion_definitivo')] });
    H(2, 'Lugar y destino del recorrido efectuado', { hideKey: hideU(u, 'origen_destino') });
    I(3, [T('Lugar de origen: '), UF(u, 'origen', 'ORIGEN', 'lugar de origen')]);
    I(3, [T('Lugar de destino: '), UF(u, 'destino', 'DESTINO', 'lugar de destino')]);
    H(2, 'Documentos');
    I(3, [T('Tarjeta de Identificación Vehicular Electrónico SUNARP con Partida Registral N° '), UF(u, 'partida_registral', 'PARTIDA', 'partida registral'), T('.')]);
    if (u.tive_datos_adicionales.trim()) I(3, [T('Otros datos técnicos de la tarjeta TIVe: '), UF(u, 'tive_datos_adicionales', 'DATOS_TIVE_ADICIONALES', 'otros datos técnicos de la TIVe', { free: true }), T('.')]);
    I(3, [T('Consultada la página web www.sunarp.gob.pe/ConsultaVehicular indica como propietario del vehículo a '), UF(u, 'propietario', 'PROPIETARIO', 'propietario'), T('.')]);
    const soat = ['soat_estado', 'soat_vigencia', 'soat_nro', 'soat_compania'].map(k => utPath(u.id, k));
    I(3, [
      T('Consultada la página web https://www.apeseg.org.pe/consultas-soat/'), G(T(' a la placa '), UF(u, 'placa', 'PLACA', 'placa')),
      G(T(', '), UF(u, 'soat_estado', 'SOAT_ESTADO', 'SOAT: estado (vigente / no vigente)'), T(' en la fecha del accidente')),
      G(T(', con vigencia hasta '), UF(u, 'soat_vigencia', 'SOAT_VIGENCIA', 'SOAT: vigencia')),
      G(T(', con número de certificado '), UF(u, 'soat_nro', 'SOAT_NRO', 'SOAT: N.º de certificado')),
      G(T(', de la compañía '), UF(u, 'soat_compania', 'SOAT_CIA', 'SOAT: compañía')),
      T('.'),
    ], { requiredPaths: soat, hideKey: hideU(u, 'soat') });
    const citv = ['citv_estado', 'citv_vigencia', 'citv_nro'].map(k => utPath(u.id, k));
    I(3, [
      T('Consultada la página web https://rec.mtc.gob.pe/Citv/ArConsultaCitv'), G(T(' a la placa '), UF(u, 'placa', 'PLACA', 'placa')),
      G(T(', '), UF(u, 'citv_estado', 'CITV_ESTADO', 'CITV: estado'), T(' a la fecha del accidente')),
      G(T(', con vigencia hasta '), UF(u, 'citv_vigencia', 'CITV_VIGENCIA', 'CITV: vigencia')),
      G(T(', con número de certificado '), UF(u, 'citv_nro', 'CITV_NRO', 'CITV: N.º de certificado')),
      T('.'),
    ], { requiredPaths: citv, hideKey: hideU(u, 'citv') });
    H(2, 'Examen del vehículo', { hideKey: hideU(u, 'examen') });
    P(2, [
      T('Fue examinado por el Técnico Perito en Constatación de Daños Materiales'),
      G(T(', '), UF(u, 'perito', 'PERITO', 'perito')),
      G(T(', el '), UF(u, 'fecha_peritaje', 'FECHA_PERITAJE', 'fecha del peritaje')),
      G(T(', en '), UF(u, 'lugar_peritaje', 'LUGAR_PERITAJE', 'lugar del peritaje')),
      T(', con resultado:'),
    ], { requiredPaths: ['perito', 'fecha_peritaje', 'lugar_peritaje'].map(k => utPath(u.id, k)) });
    P(2, [T('Por sistemas:', { bold: true, underline: true })], { keepNext: true, intro: true });
    ([
      ['SISTEMA ELÉCTRICO', 'sist_electrico', 'SIST_ELECTRICO'], ['SISTEMA DE FRENOS', 'sist_frenos', 'SIST_FRENOS'],
      ['SISTEMA DE DIRECCIÓN', 'sist_direccion', 'SIST_DIRECCION'], ['SISTEMA DE TRANSMISIÓN', 'sist_transmision', 'SIST_TRANSMISION'],
      ['SISTEMA DE SUSPENSIÓN', 'sist_suspension', 'SIST_SUSPENSION'], ['PLANTA MOTRIZ', 'planta_motriz', 'PLANTA_MOTRIZ'],
      ['Otros', 'sist_otros', 'SIST_OTROS'],
    ] as const).forEach(([lbl, key, mk]) => I(3, [T(`${lbl}: `, { bold: true }), UF(u, key, mk, lbl.toLowerCase(), { free: true, optional: key === 'sist_otros' })]));
    H(2, 'Daños constatados en el vehículo');
    if (u.danos.some(d => d.trim())) u.danos.forEach(d => d.trim() && B(2, [T(d)]));
    else B(2, [F(utPath(u.id, 'danos'), `DANOS_UT${n}`, `UT-${n}: daños constatados`)]);
    if (u.ocupantes.length) {
      H(2, 'Ocupantes');
      u.ocupantes.forEach(o => {
        const O = (k: string, label: string, o2: Partial<FieldSeg> = {}) => F(ocPath(u.id, o.id, k), 'OCUPANTE', `UT-${n}: ocupante – ${label}`, { silent: true, ...o2 });
        const dniTxt = /sin/i.test(o.dni) ? T(', sin documentos') : G(T(', con DNI N° '), O('dni', 'DNI'));
        I(3, [
          G(O('nombres', 'nombre')), G(T(' ('), O('edad', 'edad'), T(')')), dniTxt,
          G(T(', natural de '), O('natural_de','natural de')), G(T(', estado civil '), O('estado_civil','estado civil')),
          G(T(', ocupación '), O('ocupacion','ocupación')), G(T(', con domicilio '), O('domicilio','domicilio')),
          G(T(', grado de instrucción '), O('grado_instruccion','grado de instrucción')),
          G(T(', trasladado(a) a '), O('centro_medico', 'centro médico')),
          G(T(' por '), O('traslado_por', 'trasladado por')),
          G(T(', atendido(a) por el médico de turno '), O('medico', 'médico')),
          G(T(', CMP '), O('cmp', 'CMP')),
          G(T(', con diagnóstico: '), O('diagnostico', 'diagnóstico')),
          T('.'),
        ]);
        if (o.cml_nro || o.cml_fecha || o.cml_conclusiones) I(3, [T('Certificado médico legal: '), O('cml_nro','número'), G(T(', de fecha '),O('cml_fecha','fecha')), G(T(', conclusiones: '),O('cml_conclusiones','conclusiones')), T('.')]);
        if (o.declaracion_texto) I(3, [T('Declaración del ocupante '), O('nombres','nombre'), G(T(', recepcionada el '),O('declaracion_fecha','fecha')), G(T(' a horas '),O('declaracion_hora','hora')), G(T(', por '),O('declaracion_recepcionada_por','recepcionada por')), T(': “'),O('declaracion_texto','declaración'),T('”')]);
      });
    }
  });
  if (!c.unidades.length) P(0, [F('c.unidades', 'UNIDADES', 'Unidades participantes (agregue al menos una)')]);
  anchor('III');

  // ══ IV. VERSIONES ════════════════════════════════════════════════════════
  sec = 'IV';
  H(0, 'VERSIONES CON RELACIÓN AL EVENTO');
  c.unidades.forEach(u => {
    const n = u.numero;
    if (u.tipo === 'otro') return;
    const dosaje = () => {
      H(4, 'Dosaje etílico', { hideKey: hideU(u, 'dosaje') });
      P(4, [
        T('Conforme al Certificado de Dosaje Etílico'), G(T(' N° '), UF(u, 'dosaje_nro', 'DOSAJE_NRO', 'dosaje: N.º de certificado')),
        G(T(', de fecha '), UF(u, 'dosaje_fecha', 'DOSAJE_FECHA', 'dosaje: fecha')),
        G(T(', practicado por '), UF(u, 'dosaje_unidad', 'DOSAJE_UNIDAD', 'dosaje: practicado por')),
        G(T(', da como resultado: '), UF(u, 'dosaje_resultado', 'DOSAJE_RESULTADO', 'dosaje: resultado')),
        T('.'),
      ], { requiredPaths: ['dosaje_nro', 'dosaje_resultado'].map(k => utPath(u.id, k)) });
      H(4, 'Examen toxicológico', { hideKey: hideU(u, 'toxicologico') });
      FREE(4, utPath(u.id, 'toxicologico'), `TOXICOLOGICO_UT${n}`, `UT-${n}: examen toxicológico`);
    };
    const cml = (titulo: string) => {
      H(4, titulo, { hideKey: hideU(u, 'cml') });
      P(4, [
        T('Conforme el Certificado Médico Legal'), G(T(' N° '), UF(u, 'cml_nro', 'CML_NRO', 'certificado médico legal: N.º')),
        G(T(', de fecha '), UF(u, 'cml_fecha', 'CML_FECHA', 'certificado médico legal: fecha')),
        G(T(', con las siguientes conclusiones: '), UF(u, 'cml_conclusiones', 'CML_CONCLUSIONES', 'certificado médico legal: conclusiones', { free: true })),
        T('.'),
      ], { requiredPaths: ['cml_nro', 'cml_conclusiones'].map(k => utPath(u.id, k)) });
    };
    const atencionActa = () => {
      const L = (k: string, label: string) => UF(u, k, 'LESIONES', label, { silent: true });
      if (![u.lesiones_centro, u.lesiones_medico, u.lesiones_diagnostico].some(v => v.trim())) return;
      H(4, 'Atención médica según acta');
      P(4, [
        T('Según el acta de intervención policial, fue atendido(a)'),
        G(T(' en '), L('lesiones_centro', 'centro médico')),
        G(T(' por el médico de turno '), L('lesiones_medico', 'médico')),
        G(T(', CMP '), L('lesiones_cmp', 'CMP')),
        G(T(', con diagnóstico: '), L('lesiones_diagnostico', 'diagnóstico')),
        T('.'),
      ]);
    };
    const necropsia = () => {
      if (!u.fallecido) return;
      H(4, 'Protocolo de necropsia', { hideKey: hideU(u, 'necropsia') });
      FREE(4, utPath(u.id, 'protocolo_necropsia'), `NECROPSIA_UT${n}`, `UT-${n}: protocolo de necropsia`);
    };

    if (u.tipo === 'peaton') {
      H(1, `PEATÓN UT${n}`);
      H(3, 'Diligencias efectuadas');
      if (u.fallecido) {
        H(4, 'Declaración del familiar', { hideKey: hideU(u, 'declaracion_familiar') });
        FREE(4, utPath(u.id, 'peaton_declaracion_familiar'), `DECLARACION_FAMILIAR_UT${n}`, `UT-${n}: declaración del familiar`);
        H(4, 'Examen de cadáver', { hideKey: hideU(u, 'examen_cadaver') });
        FREE(4, utPath(u.id, 'peaton_examen_cadaver'), `EXAMEN_CADAVER_UT${n}`, `UT-${n}: examen de cadáver`);
      } else {
        H(4, 'Declaración', { hideKey: hideU(u, 'declaracion') });
        P(4, declaracionSegs(u), { requiredPaths: [utPath(u.id, 'declaracion_fecha'), utPath(u.id, 'declaracion_recepcionada_por')] });
      }
      H(3, 'Documentos instrumentales');
      dosaje();
      if (!u.fallecido) cml('Reconocimiento médico legal');
      atencionActa();
      necropsia();
      if (u.fallecido) {
        H(3, 'Acta de levantamiento de cadáver', { hideKey: hideU(u, 'levantamiento') });
        H(4, 'Estudio de prendas');
        FREE(4, utPath(u.id, 'peaton_levantamiento_prendas'), `ESTUDIO_PRENDAS_UT${n}`, `UT-${n}: levantamiento – estudio de prendas`);
        H(4, 'Estudio de lesiones');
        FREE(4, utPath(u.id, 'peaton_levantamiento_lesiones'), `ESTUDIO_LESIONES_UT${n}`, `UT-${n}: levantamiento – estudio de lesiones`);
        H(3, 'Certificado de necropsia', { hideKey: hideU(u, 'certificado_necropsia') });
        FREE(3, utPath(u.id, 'peaton_certificado_necropsia'), `CERTIFICADO_NECROPSIA_UT${n}`, `UT-${n}: certificado de necropsia`);
      }
      return;
    }

    H(1, [T(`CONDUCTOR UT${n}`), G(T(' ('), UF(u, 'carroceria', 'CARROCERIA', 'carrocería'), T(')'))]);
    H(3, 'Generales de Ley');
    P(3, generales(u));
    H(3, 'Diligencias efectuadas');
    H(4, 'Declaración', { hideKey: hideU(u, 'declaracion') });
    P(4, declaracionSegs(u), { requiredPaths: [utPath(u.id, 'declaracion_fecha'), utPath(u.id, 'declaracion_recepcionada_por')] });
    H(3, 'Documentos instrumentales');
    H(4, 'Licencia de conducir', { hideKey: hideU(u, 'licencia') });
    P(4, [T('Se hizo la consulta a través del portal MTC, al link: https://licencias.mtc.gob.pe/#/index, arrojando: '), UF(u, 'licencia', 'LICENCIA', 'licencia de conducir (resultado de la consulta)', { free: true })],
      { requiredPaths: [utPath(u.id, 'licencia')], align: 'left' });
    dosaje();
    cml('Certificado médico legal');
    atencionActa();
    H(4, 'Récord del conductor', { hideKey: hideU(u, 'record') });
    P(4, [
      T('Al verificar en la página web del MTC (www.mtc.gob.pe) mediante sistema de licencia de conducir por puntos'),
      G(T(', al ingresar el nombre de '), NAME(u)), G(T(' ('), UF(u, 'edad', 'EDAD', 'edad'), T(')')), G(T(' y DNI N° '), UF(u, 'dni', 'DNI', 'DNI')),
      T(', indica: '), UF(u, 'record_conductor', 'RECORD', 'récord del conductor', { free: true }),
    ], { requiredPaths: [utPath(u.id, 'record_conductor')] });
    necropsia();
    H(4, 'Revisión técnica', { hideKey: hideU(u, 'revision_tecnica') });
    FREE(4, utPath(u.id, 'revision_tecnica'), `REVISION_TECNICA_UT${n}`, `UT-${n}: revisión técnica`);
    H(4, 'Peritaje de daños', { hideKey: hideU(u, 'peritaje_danos') });
    FREE(4, utPath(u.id, 'peritaje_danos'), `PERITAJE_DANOS_UT${n}`, `UT-${n}: peritaje de daños`);
    H(4, 'Antecedentes y requisitoria', { hideKey: hideU(u, 'antecedentes') });
    FREE(4, utPath(u.id, 'antecedentes_requisitoria'), `ANTECEDENTES_REQUISITORIA_UT${n}`, `UT-${n}: antecedentes y requisitoria`);
  });

  H(1, 'EFECTIVO POLICIAL INTERVINIENTE', { hideKey: 'efectivo' });
  H(3, 'Generales de Ley');
  FREE(3, 'c.efectivo_policial.generales', 'GENERALES_EFECTIVO', 'Efectivo policial: generales de ley');
  H(3, 'Declaración');
  FREE(3, 'c.efectivo_policial.declaracion', 'DECLARACION_EFECTIVO', 'Efectivo policial: declaración');
  H(3, 'Observaciones');
  FREE(3, 'c.efectivo_policial.observaciones', 'OBSERVACIONES_EFECTIVO', 'Efectivo policial: observaciones', { optional: true });

  c.testigos.forEach((t, i) => {
    const lbl = `Testigo ${i + 1} (${t.tipo})`;
    H(1, t.tipo === 'presencial' ? 'TESTIGO PRESENCIAL' : 'TESTIGO REFERENCIAL');
    H(3, 'Generales de Ley');
    FREE(3, testigoPath(t.id, 'generales'), `GENERALES_TESTIGO_${i + 1}`, `${lbl}: generales de ley`);
    H(3, 'Aspectos de testificación');
    FREE(3, testigoPath(t.id, 'aspectos'), `ASPECTOS_TESTIGO_${i + 1}`, `${lbl}: aspectos de testificación`);
    H(3, 'Entrevista');
    FREE(3, testigoPath(t.id, 'entrevista'), `ENTREVISTA_TESTIGO_${i + 1}`, `${lbl}: entrevista`, { optional: true });
    H(3, 'Declaración');
    FREE(3, testigoPath(t.id, 'declaracion'), `DECLARACION_TESTIGO_${i + 1}`, `${lbl}: declaración`);
  });
  anchor('IV');

  // ══ V. DESCRIPCIÓN ANALÍTICA ═════════════════════════════════════════════
  sec = 'V';
  H(0, 'DESCRIPCIÓN ANALÍTICA');
  H(1, 'INSPECCIÓN TÉCNICO POLICIAL');
  P(1, [
    T(`Fue realizada por personal PNP de la sección de investigación de accidentes de tránsito de la ${s.dependencia}`),
    G(T(' '), CF('instructor_itp', 'INSTRUCTOR_ITP', 'ITP: instructor')),
    G(T(', '), CF('delegacion_itp', 'DELEGACION_ITP', 'ITP: delegación')),
    G(T(', con participación de '), CF('participantes_itp', 'PARTICIPANTES_ITP', 'ITP: participantes')),
    T(', con el siguiente resultado:'),
  ], { keepNext: true });
  H(2, 'Llegada al lugar del evento');
  FREE(2, 'c.llegada_escena', 'LLEGADA_ESCENA', 'ITP: llegada al lugar del evento');
  H(2, 'Método utilizado de ingreso a la escena del evento');
  FREE(2, 'c.textos_fijos.metodo_ingreso', 'METODO_INGRESO', 'ITP: método de ingreso');
  H(2, 'Perennización');
  FREE(2, 'c.textos_fijos.perennizacion', 'PERENNIZACION', 'ITP: perennización');
  H(2, 'Referente a la vía');
  ([
    ['Configuración', 'via_configuracion', 'VIA_CONFIGURACION'], ['Material y estado de la calzada', 'via_material', 'VIA_MATERIAL'],
    ['Dispositivos de control de tránsito', 'via_dispositivos', 'VIA_DISPOSITIVOS'], ['Ordenamiento del tránsito', 'via_ordenamiento', 'VIA_ORDENAMIENTO'],
    ['Área de maniobrabilidad', 'via_maniobrabilidad', 'VIA_MANIOBRABILIDAD'], ['Iluminación', 'via_iluminacion', 'VIA_ILUMINACION'],
    ['Visibilidad', 'via_visibilidad', 'VIA_VISIBILIDAD'], ['Intensidad vehicular', 'via_intensidad', 'VIA_INTENSIDAD'],
    ['Fluidez vehicular', 'via_fluidez', 'VIA_FLUIDEZ'],
  ] as const).forEach(([lbl, key, mk]) => I(3, [T(`${lbl}: `, { bold: true }), CF(key, mk, `Vía: ${lbl.toLowerCase()}`, { free: true })], { hideKey: key }));
  H(2, 'Medidas de la vía');
  c.vias_medidas.forEach((v, i) => {
    I(3, [F(viaPath(v.id, 'nombre_via'), `VIA_${i + 1}_NOMBRE`, `Medidas: nombre de la vía ${i + 1}`, { bold: true }), T(':', { bold: true })]);
    const ms = v.medidas.filter(m => m.trim());
    if (ms.length) ms.forEach(m => B(3, [T(m)]));
    else B(3, [F(viaPath(v.id, 'medidas'), `VIA_${i + 1}_MEDIDAS`, `Medidas de la vía ${i + 1}`, { value: '' })]);
  });
  H(2, 'Condiciones climatéricas');
  FREE(2, 'c.clima', 'CLIMA', 'Condiciones climatéricas');
  H(2, 'Punto de referencia (P.R.)');
  P(2, [T('Se ha utilizado como punto de referencia '), CF('punto_referencia', 'PUNTO_REFERENCIA', 'Punto de referencia'), T('.')]);
  if (c.croquis_imagen) push({ k: 'image', depth: 2, image: c.croquis_imagen, maxWidthPx: 480 });
  else P(2, [F('c.croquis_imagen', 'IMAGEN_CROQUIS', 'Croquis / imagen (opcional)', { value: '', optional: true })], { align: 'center' });
  H(2, 'Referente a las evidencias');
  ([['Evidencia biológica', 'evid_biologica', 'EVID_BIOLOGICA'], ['Evidencia material', 'evid_material', 'EVID_MATERIAL'], ['Evidencia física', 'evid_fisica', 'EVID_FISICA']] as const)
    .forEach(([lbl, key, mk]) => I(3, [T(`${lbl}: `, { bold: true }), CF(key, mk, lbl, { free: true })], { hideKey: key }));
  H(2, 'Zona de conflicto');
  P(2, [T('Teniendo en consideración:', { bold: true })], { keepNext: true });
  c.textos_fijos.zona_conflicto_considerar.filter(x => x.trim()).forEach(x => B(2, rich(x), { requiredPaths: [] }));
  P(2, [T('Se ha llegado a determinar que:', { bold: true })], { keepNext: true, intro: true });
  ([
    ['Área de impacto de las unidades participantes', 'zona_impacto', 'AREA_IMPACTO'], ['Punto de despiste', 'zona_despiste', 'PUNTO_DESPISTE'],
    ['Área de volcadura', 'zona_volcadura', 'AREA_VOLCADURA'], ['Área de caída', 'zona_caida', 'AREA_CAIDA'],
  ] as const).forEach(([lbl, key, mk]) => I(3, [T(`${lbl}: `, { bold: true }), CF(key, mk, `Zona de conflicto: ${lbl.toLowerCase()}`, { free: true })], { hideKey: key }));
  H(2, 'Posiciones finales');
  c.unidades.forEach(u => I(3, [T(`UT-${u.numero}: `, { bold: true }), UF(u, 'posicion_final', 'POSICION_FINAL', 'posición final', { free: true })]));
  if (c.observaciones_itp.trim()) { H(2, 'Observaciones'); FREE(2, 'c.observaciones_itp', 'OBSERVACIONES_ITP', 'ITP: observaciones'); }
  anchor('V.A');

  H(1, 'CÁLCULO Y DETERMINACIÓN DE VELOCIDAD', { hideKey: 'velocidad' });
  vehiculos.forEach(u => {
    H(2, `De la Unidad de Tránsito N° ${u.numero} (UT-${u.numero})`);
    FREE(2, utPath(u.id, 'velocidad'), `VELOCIDAD_UT${u.numero}`, `UT-${u.numero}: cálculo de velocidad`);
  });
  const analisis = (titulo: string, key: string, marker: string, hideKey?: string) => {
    H(1, titulo, { hideKey });
    FREE(1, casePath(key), marker, titulo.charAt(0) + titulo.slice(1).toLocaleLowerCase('es-PE'));
  };
  analisis('ANÁLISIS COMPARATIVO DE DAÑOS', 'analisis_danos', 'ANALISIS_DANOS', 'analisis_danos');
  analisis('ANÁLISIS DE LESIONES', 'analisis_lesiones', 'ANALISIS_LESIONES', 'analisis_lesiones');
  analisis('ANÁLISIS DE DAÑOS Y LESIONES', 'analisis_danos_lesiones', 'ANALISIS_DANOS_LESIONES', 'analisis_danos_lesiones');
  analisis('ANÁLISIS DE EVIDENCIAS', 'analisis_evidencias', 'ANALISIS_EVIDENCIAS', 'analisis_evidencias');
  analisis('ANÁLISIS DE LA VÍA', 'analisis_via', 'ANALISIS_VIA', 'analisis_via');

  H(1, 'ANÁLISIS DE VERSIÓN', { hideKey: 'analisis_version' });
  c.unidades.forEach(u => {
    if (u.tipo === 'otro' || (u.tipo === 'peaton' && u.fallecido)) return;
    if (u.tipo === 'peaton') H(2, `Versión del peatón (UT-${u.numero})`);
    else H(2, [T(`Versión del conductor de la UT-${u.numero}`), G(T(' ('), UF(u, 'carroceria', 'CARROCERIA', 'carrocería'), T(')'))]);
    const quien = u.tipo === 'peaton' ? 'del peatón' : 'del conductor';
    P(2, [
      T(`Según la versión ${quien}`),
      G(T(' recepcionada el '), UF(u, 'declaracion_fecha', 'FECHA_DECLARACION', 'declaración: fecha')),
      G(T(' a horas '), UF(u, 'declaracion_hora', 'HORA_DECLARACION', 'declaración: hora'), T(' aprox.')),
      G(T(', por '), UF(u, 'declaracion_recepcionada_por', 'RECEPCION_DECLARACION', 'declaración: recepcionada por')),
      G(T(', por delegación del '), UF(u, 'declaracion_fiscal_delegado', 'FISCAL_DELEGADO', 'fiscal delegado', { optional: true })),
      ...(u.declaracion_con_abogado ? [G(T(', en compañía de su abogado defensor '), UF(u, 'declaracion_abogado', 'ABOGADO_DEFENSOR', 'abogado defensor')), G(T(', CALL N° '), UF(u, 'declaracion_abogado_call', 'CALL_ABOGADO', 'CALL del abogado'))] : []),
      T(', declarando lo siguiente: “'), UF(u, 'declaracion_texto', 'DECLARACION', 'declaración: texto', { free: true }), T('”'),
    ], { requiredPaths: [utPath(u.id, 'declaracion_texto')] });
  });
  FREE(1, 'c.conclusion_versiones', 'CONCLUSION_VERSIONES', 'Conclusión del análisis de versiones', { prefix: [T('Se concluye que ')] });
  analisis('ANÁLISIS DE DERECHO DE PASO', 'analisis_derecho_paso', 'ANALISIS_DERECHO_PASO', 'analisis_derecho_paso');
  analisis('OTROS ANÁLISIS NECESARIOS', 'otros_analisis', 'OTROS_ANALISIS', 'otros_analisis');

  H(1, 'ANÁLISIS INTEGRAL');
  P(1, [T('Teniendo en consideración:', { bold: true })], { keepNext: true });
  c.textos_fijos.integral_considerar.filter(x => x.trim()).forEach(x => B(1, rich(x), { requiredPaths: [] }));
  P(1, [T('Se ha llegado a establecer:', { bold: true })], { keepNext: true });
  I(3, [
    T('Que, el accidente de tránsito se produjo'), G(T(' el '), CF('fecha_accidente', 'FECHA_ACCIDENTE', 'Fecha del accidente')),
    G(T(' a las '), CF('hora_accidente', 'HORA_ACCIDENTE', 'Hora del accidente'), T(' horas aproximadamente')),
    G(T(', en '), CF('lugar', 'LUGAR', 'Lugar del hecho')),
    G(T(', jurisdicción de '), CF('jurisdiccion', 'JURISDICCION', 'Jurisdicción policial')),
    T('.'),
  ]);
  c.unidades.forEach(u => {
    const n = u.numero;
    const extra = UF(u, 'analisis_especifico', 'ANALISIS', 'análisis integral específico', { free: true });
    if (u.tipo === 'peaton') {
      P(3, [
        T(`Que el peatón (UT-${n})`), G(T(' '), NAME(u, 'PEATON')),
        G(T(', '), UF(u, 'peaton_actividad', 'ACTIVIDAD_PEATON', 'actividad del peatón')),
        G(T(', con sentido de desplazamiento '), UF(u, 'peaton_sentido', 'SENTIDO_PEATON', 'sentido de desplazamiento')),
        T('. '), extra,
      ]);
    } else if (u.tipo === 'otro') {
      P(3, [T(`Que la UT-${n}`), G(T(' '), UF(u, 'descripcion', 'DESCRIPCION', 'descripción')), T('. '), extra], { requiredPaths: [utPath(u.id, 'descripcion'), utPath(u.id, 'analisis_especifico')] });
    } else {
      P(3, [
        T(`Que la UT${n}`), G(T(', conducida por la persona de '), NAME(u)),
        G(T(', quien conducía el '), UF(u, 'carroceria', 'CARROCERIA', 'carrocería', { value: u.carroceria.toLocaleLowerCase('es-PE') })),
        G(T(' '), UF(u, 'marca', 'MARCA', 'marca')), G(T(' '), UF(u, 'modelo', 'MODELO', 'modelo')),
        G(T(' de placa de rodaje '), UF(u, 'placa', 'PLACA', 'placa')),
        G(T(', circulando por '), UF(u, 'via_circulacion', 'VIA', 'vía de circulación')),
        G(T(' en sentido de '), UF(u, 'sentido_circulacion_definitivo', 'SENTIDO', 'sentido de circulación (definitivo)')),
        G(T(', en estado de '), UF(u, 'ecuanimidad', 'ECUANIMIDAD', 'estado (ecuanimidad)')),
        G(T(', al presentar '), UF(u, 'dosaje_resultado', 'DOSAJE_RESULTADO', 'dosaje: resultado')),
        G(T(', conforme al Certificado de Dosaje Etílico N° '), UF(u, 'dosaje_nro', 'DOSAJE_NRO', 'dosaje: N.º de certificado')),
        G(T(' de fecha '), UF(u, 'dosaje_fecha', 'DOSAJE_FECHA', 'dosaje: fecha')),
        T('. '), extra,
      ]);
    }
  });
  I(3, [T('Motivo por el cual se produce el impacto: '), CF('dinamica_impacto', 'DINAMICA_IMPACTO', 'Dinámica / motivo del impacto', { free: true })]);
  const part: Seg[] = [];
  c.unidades.forEach((u, i) => {
    const sep = i === 0 ? (u.tipo === 'otro' ? 'de ' : 'del ') : i === c.unidades.length - 1 ? ' y el ' : ', el ';
    if (u.tipo === 'peaton') part.push(T(`${sep}peatón `), NAME(u, 'PEATON'), T(` (UT-${u.numero})`));
    else if (u.tipo === 'otro') part.push(T(i === 0 ? 'de ' : sep.replace(' el ', ' ')), UF(u, 'descripcion', 'DESCRIPCION', 'descripción', { fallback: 'otro participante' }), T(` (UT-${u.numero})`));
    else part.push(
      T(sep), UF(u, 'carroceria', 'CARROCERIA', 'carrocería', { value: u.carroceria.toLocaleLowerCase('es-PE'), fallback: 'vehículo' }),
      G(T(' '), UF(u, 'marca', 'MARCA', 'marca')), G(T(' '), UF(u, 'modelo', 'MODELO', 'modelo')),
      G(T(' de placa de rodaje '), UF(u, 'placa', 'PLACA', 'placa')), T(` (UT-${u.numero})`),
    );
  });
  I(3, [
    T('El presente hecho reviste las características de un '), CF('clase_accidente', 'CLASE_ACCIDENTE', 'Clase de accidente (manual)'),
    T(', con la participación '), ...part,
    G(T(', con el resultado de '), CF('consecuencia', 'CONSECUENCIA', 'Consecuencia')), T('.'),
  ], { requiredPaths: [casePath('clase_accidente')] });
  anchor('V');

  // ══ VI. CONCLUSIONES ═════════════════════════════════════════════════════
  sec = 'VI';
  H(0, 'CONCLUSIONES');
  H(1, 'FACTOR INTERVINIENTE');
  H(2, 'FACTOR DETERMINANTE', { hideKey: 'factor_determinante' });
  FREE(2, 'c.factor_determinante', 'FACTOR_DETERMINANTE', 'Factor determinante');
  H(2, 'FACTOR PREDOMINANTE', { hideKey: 'factor_predominante' });
  FREE(2, 'c.factor_predominante', 'FACTOR_PREDOMINANTE', 'Factor predominante');
  H(2, 'FACTOR CONTRIBUTIVO', { hideKey: 'factor_contributivo' });
  FREE(2, 'c.factor_contributivo', 'FACTOR_CONTRIBUTIVO', 'Factor contributivo');
  anchor('VI.A');

  H(1, 'INFRACCIONES ADMINISTRATIVAS');
  c.unidades.forEach(u => {
    const n = u.numero;
    if (u.tipo === 'otro') return;
    if (u.tipo === 'peaton') {
      H(2, `UNIDAD DE TRÁNSITO N° ${n} (PEATÓN)`, { hideKey: hideU(u, 'infracciones') });
      P(2, [T('El peatón'), G(T(' '), NAME(u, 'PEATON')), G(T(' ('), UF(u, 'edad', 'EDAD', 'edad'), T(')')), T(', ha incurrido en las siguientes inobservancias al Reglamento Nacional de Tránsito (RNT):')], { intro: true });
    } else {
      H(2, [T(`UNIDAD DE TRÁNSITO N° ${n}`), G(T(' ('), UF(u, 'placa', 'PLACA', 'placa'), T(')'))], { hideKey: hideU(u, 'infracciones') });
      P(2, [
        T('El conductor del vehículo'),
        G(T(' Categoría '), UF(u, 'categoria', 'CATEGORIA', 'categoría')),
        G(T(', marca '), UF(u, 'marca', 'MARCA', 'marca')),
        G(T(', modelo '), UF(u, 'modelo', 'MODELO', 'modelo')),
        G(T(', carrocería '), UF(u, 'carroceria', 'CARROCERIA', 'carrocería')),
        G(T(', color '), UF(u, 'color', 'COLOR', 'color')),
        G(T(', de placa de rodaje N° '), UF(u, 'placa', 'PLACA', 'placa')),
        G(T(', la persona de '), NAME(u)),
        G(T(' ('), UF(u, 'edad', 'EDAD', 'edad'), T(')')),
        T(', ha incurrido en las siguientes inobservancias al Reglamento Nacional de Tránsito (RNT):'),
      ], { intro: true });
    }
    if (u.infracciones.length) {
      u.infracciones.forEach(inf => B(2, [
        T(`Art. ${inf.articulo}`, { bold: true }),
        ...(inf.titulo ? [T(` – ${inf.titulo}`, { bold: true })] : []),
        ...(inf.texto ? [T(`: “${inf.texto}”`)] : []),
        ...(inf.explicacion.trim() ? [T(` ${inf.explicacion.trim()}`)] : []),
      ]));
    } else {
      P(2, [F(utPath(u.id, 'infracciones'), `INFRACCIONES_UT${n}`, `UT-${n}: infracciones al RNT`, { value: '' })]);
    }
  });
  anchor('VI.B');

  // ══ VII. OBSERVACIONES ═══════════════════════════════════════════════════
  sec = 'VII';
  H(0, 'OBSERVACIONES');
  FREE(0, 'c.observaciones', 'OBSERVACIONES', 'Observaciones');
  anchor('VII');

  // ══ VIII. ANEXOS ═════════════════════════════════════════════════════════
  sec = 'VIII';
  H(0, 'ANEXOS');
  if (c.anexos.some(a => a.trim())) c.anexos.forEach(a => a.trim() && B(0, rich(a), { requiredPaths: [] }));
  else B(0, [F('c.anexos', 'ANEXO', 'Anexos')]);
  anchor('VIII');

  // ══ FECHA Y FIRMA ════════════════════════════════════════════════════════
  sec = 'FIRMA';
  P(0, [T(`${s.ciudad_firma}, `), CF('fecha_informe', 'FECHA_INFORME', 'Fecha del informe'), T('.')], { align: 'right', before: 360, after: 240 });
  P(0, [T('EL INSTRUCTOR', { bold: true })], { align: 'center', keepNext: true, after: 120 });
  push({ k: 'spacer' });
  push({ k: 'spacer' });
  P(0, [CF('instructor', 'FIRMA_Y_SELLO', 'Instructor (grado y nombre bajo la firma)')], { align: 'center', after: 0 });

  return blocks;

  // ── párrafos compartidos ──
  function generales(u: UnidadTransito): Seg[] {
    return [
      NAME(u, u.tipo === 'peaton' ? 'PEATON' : 'CONDUCTOR'),
      G(T(' ('), UF(u, 'edad', 'EDAD', 'edad'), T(')')),
      G(T(', natural de '), UF(u, 'natural_de', 'NATURAL', 'natural de')),
      G(T(', estado civil '), UF(u, 'estado_civil', 'ESTADO_CIVIL', 'estado civil')),
      G(T(', ocupación '), UF(u, 'ocupacion', 'OCUPACION', 'ocupación')),
      /sin/i.test(u.dni) ? T(', sin documentos de identidad') : G(T(', con DNI N° '), UF(u, 'dni', 'DNI', 'DNI')),
      G(T(', grado de instrucción '), UF(u, 'grado_instruccion', 'INSTRUCCION', 'grado de instrucción')),
      G(T(', con domicilio '), UF(u, 'domicilio', 'DOMICILIO', 'domicilio')),
      G(T(', celular '), UF(u, 'celular', 'CELULAR', 'celular', { optional: true })),
      G(T(', fecha de nacimiento '), UF(u, 'fecha_nacimiento', 'NACIMIENTO', 'fecha de nacimiento')),
      T('.'),
    ];
  }
  function declaracionSegs(u: UnidadTransito): Seg[] {
    return [
      T('Recepcionada'),
      G(T(' el '), UF(u, 'declaracion_fecha', 'FECHA_DECLARACION', 'declaración: fecha')),
      G(T(' a horas '), UF(u, 'declaracion_hora', 'HORA_DECLARACION', 'declaración: hora'), T(' aprox.')),
      G(T(', por '), UF(u, 'declaracion_recepcionada_por', 'RECEPCION_DECLARACION', 'declaración: recepcionada por')),
      T('.'),
    ];
  }
}
