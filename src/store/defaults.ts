import { CaseData, Catalogos, Ocupante, Settings, Testigo, UnidadTransito, UTType, ViaMedida, TextosFijos } from '../types';
import { uid } from '../lib/idb';

export function newUT(numero: number, tipo: UTType = 'vehiculo'): UnidadTransito {
  return {
    id: uid(), numero, tipo, fallecido: false, ocultos: [],
    categoria: '', marca: '', modelo: '', carroceria: '', color: '', placa: '',
    motor: '', vin: '', longitud: '', altura: '', ancho: '',
    via_circulacion: '', sentido_circulacion_acta: '', sentido_circulacion_definitivo: '',
    origen: '', destino: '', partida_registral: '', tive_datos_adicionales: '', propietario: '',
    soat_estado: '', soat_vigencia: '', soat_nro: '', soat_compania: '',
    citv_estado: '', citv_vigencia: '', citv_nro: '',
    perito: '', fecha_peritaje: '', lugar_peritaje: '',
    sist_electrico: '', sist_frenos: '', sist_direccion: '', sist_transmision: '',
    sist_suspension: '', planta_motriz: '', sist_otros: '',
    danos: [], danos_preliminares_acta: '', posicion_final: '', velocidad: '',
    situacion: '', consecuencia_ut: '',
    nombres: '', apellidos: '', edad: '', fecha_nacimiento: '', natural_de: '',
    estado_civil: '', ocupacion: '', dni: '', grado_instruccion: '', domicilio: '', celular: '',
    declaracion_fecha: '', declaracion_hora: '', declaracion_recepcionada_por: '', declaracion_fiscal_delegado: '', declaracion_abogado: '', declaracion_abogado_call: '', declaracion_con_abogado: false, declaracion_texto: '', version_acta: '',
    licencia: '', dosaje_nro: '', dosaje_fecha: '', dosaje_unidad: '', dosaje_resultado: '',
    toxicologico: '', cml_nro: '', cml_fecha: '', cml_conclusiones: '',
    record_conductor: '', protocolo_necropsia: '', revision_tecnica: '',
    peritaje_danos: '', antecedentes_requisitoria: '', ecuanimidad: '',
    lesiones_centro: '', lesiones_medico: '', lesiones_cmp: '', lesiones_diagnostico: '',
    peaton_sentido: '', peaton_actividad: '', peaton_observaciones: '',
    peaton_declaracion_familiar: '', peaton_examen_cadaver: '',
    peaton_levantamiento_prendas: '', peaton_levantamiento_lesiones: '', peaton_certificado_necropsia: '',
    descripcion: '', observaciones_otro: '',
    ocupantes: [], infracciones: [], analisis_especifico: '',
  };
}

export function newOcupante(partial: Partial<Ocupante> = {}): Ocupante {
  return {
    id: uid(), nombres: '', edad: '', dni: '', centro_medico: '', medico: '', cmp: '',
    diagnostico: '', traslado_por: '', natural_de: '', estado_civil: '', ocupacion: '', domicilio: '', grado_instruccion: '',
    declaracion_fecha: '', declaracion_hora: '', declaracion_recepcionada_por: '', declaracion_texto: '',
    cml_nro: '', cml_fecha: '', cml_conclusiones: '', ...partial,
  };
}

export function newTestigo(tipo: Testigo['tipo']): Testigo {
  return { id: uid(), tipo, generales: '', aspectos: '', entrevista: '', declaracion: '' };
}

export function newVia(): ViaMedida {
  return { id: uid(), nombre_via: '', medidas: [''] };
}

/** Textos ya escritos en la plantilla: precargados y editables. */
export function defaultTextosFijos(): TextosFijos {
  return {
    diligencia_itp: 'Se realizó la diligencia de Inspección Técnico Policial por parte de personal PNP de Investigaciones de Accidentes de Tránsito de la CPNP Bellavista.',
    metodo_ingreso: 'Se utilizó el método directo, mediante el cual personal PNP a cargo de la presente investigación se desplazó indistintamente por la escena del accidente.',
    perennizacion: 'Se realizaron tomas fotográficas de los indicios y lugar del accidente, para un posterior análisis.',
    zona_conflicto_considerar: [
      'El Acta de Intervención Policial.',
      'La Inspección Técnica Policial.',
      'El sentido de circulación de {{UNIDADES}}.',
      'La secuencia del accidente.',
    ],
    integral_considerar: [
      'El acta de intervención y actuados policiales.',
      'La ITP efectuada en el lugar del accidente de tránsito.',
      'La configuración de la vía ({{VIA_CONFIGURACION}}).',
      'El sentido de circulación de {{UNIDADES}}.',
      'La secuencia misma del accidente.',
    ],
  };
}

export function newCase(): CaseData {
  const now = new Date().toISOString();
  return {
    id: uid(), createdAt: now, updatedAt: now,
    n_informe: '', anio: String(new Date().getFullYear()),
    fiscal: '', cargo_fiscal: '', oficio_fiscal: '', fecha_informe: '', instructor: '',
    acta_transcripcion: '', fecha_termino_acta: '', hora_termino_acta: '',
    clase_accidente: '', consecuencia: '', lugar: '', jurisdiccion: '', clase_via: '', zona: '',
    fecha_accidente: '', hora_accidente: '', fecha_comunicacion: '', hora_comunicacion: '',
    fecha_intervencion: '', hora_intervencion: '',
    antecedentes_extra: [], diligencias_extra: [], documentos_recibidos: [],
    unidades: [],
    efectivo_policial: { generales: '', declaracion: '', observaciones: '' },
    testigos: [],
    instructor_itp: '', delegacion_itp: '', participantes_itp: '', observaciones_itp: '', llegada_escena: 'Al llegar al lugar de los hechos, se constató que la escena del evento no se encontraba protegida.',
    via_configuracion: '', via_material: '', via_dispositivos: '', via_ordenamiento: '',
    via_maniobrabilidad: '', via_iluminacion: '', via_visibilidad: '', via_intensidad: '', via_fluidez: '',
    vias_medidas: [newVia()],
    clima: '', punto_referencia: '', croquis_imagen: null,
    evid_biologica: '', evid_material: '', evid_fisica: '',
    zona_impacto: '', zona_despiste: '', zona_volcadura: '', zona_caida: '',
    analisis_danos: '', analisis_lesiones: '', analisis_danos_lesiones: '', analisis_evidencias: '',
    analisis_via: '', conclusion_versiones: '', analisis_derecho_paso: '', otros_analisis: '',
    dinamica_impacto: '', factor_determinante: '', factor_predominante: '', factor_contributivo: '',
    observaciones: '', anexos: [],
    textos_fijos: defaultTextosFijos(),
    campos_personalizados: [],
    ocultos: [],
    dejar_pendientes_marcados: true,
    field_origins: {}, field_snippets: {}, acta_values: {},
    propuestas: [], propuestas_texto: '', pistas_clase_accidente: [],
  };
}

/**
 * Completa un caso importado o de una versión anterior con los campos que falten,
 * para no romper la app ni exportar "undefined".
 */
export function normalizeCase(raw: Partial<CaseData>): CaseData {
  const base = newCase();
  const c = { ...base, ...raw } as CaseData;
  c.textos_fijos = { ...base.textos_fijos, ...(raw.textos_fijos ?? {}) };
  c.efectivo_policial = { ...base.efectivo_policial, ...(raw.efectivo_policial ?? {}) };
  c.unidades = (raw.unidades ?? []).map((u, i) => ({ ...newUT(i + 1, u.tipo ?? 'vehiculo'), ...u, numero: i + 1 }));
  c.unidades.forEach(u => { u.ocupantes = (u.ocupantes ?? []).map(o => newOcupante(o)); });
  c.testigos = (raw.testigos ?? []).map(t => ({ ...newTestigo(t.tipo ?? 'presencial'), ...t }));
  c.vias_medidas = raw.vias_medidas?.length ? raw.vias_medidas : base.vias_medidas;
  return c;
}

export function defaultSettings(): Settings {
  return {
    encabezado: ['POLICÍA NACIONAL DEL PERÚ', 'SECCIÓN INVESTIGACIÓN DE ACCIDENTES', 'DE TRÁNSITO - COMISARÍA PNP BELLAVISTA'],
    escudo: null,
    usar_escudo: true,
    titulo_seccion: 'SECCIÓN INVESTIGACIÓN DE ACCIDENTES DE TRÁNSITO',
    sufijo_informe: 'SIAT-COM.BELL-T.',
    dependencia: 'CPNP Bellavista',
    ciudad_firma: 'La Esperanza',
  };
}

/**
 * Catálogos iniciales: solo sugerencias editables. La clase de accidente debe
 * corroborarse con el manual de investigación. El catálogo RNT se entrega VACÍO:
 * el usuario lo llena con el texto oficial.
 */
export function defaultCatalogos(): Catalogos {
  return {
    clases_accidente: [
      'Choque', 'Choque frontal', 'Choque lateral', 'Choque por alcance', 'Choque en cadena',
      'Choque contra objeto fijo', 'Atropello', 'Volcadura', 'Despiste', 'Caída de pasajero',
      'Incendio de vehículo', 'Especial',
    ],
    consecuencias: [
      'Lesiones personales', 'Daños materiales', 'Lesiones personales y daños materiales',
      'Fallecido', 'Fallecido y daños materiales', 'Fallecido, lesiones personales y daños materiales',
    ],
    categorias: ['L1', 'L2', 'L3', 'L4', 'L5', 'M1', 'M2', 'M3', 'N1', 'N2', 'N3', 'O1', 'O2', 'O3', 'O4'],
    carrocerias: ['AUTOMÓVIL', 'STATION WAGON', 'CAMIONETA', 'CAMIONETA RURAL', 'PICK UP', 'MINIBÚS', 'ÓMNIBUS', 'CAMIÓN', 'TRACTO CAMIÓN', 'MOTOCICLETA', 'TRIMOTO PASAJEROS', 'TRIMOTO CARGA', 'BICICLETA'],
    grados_instruccion: ['Sin instrucción', 'Primaria incompleta', 'Primaria completa', 'Secundaria incompleta', 'Secundaria completa', 'Técnico', 'Superior incompleta', 'Superior completa'],
    estados_civiles: ['Soltero(a)', 'Casado(a)', 'Conviviente', 'Divorciado(a)', 'Viudo(a)'],
    clases_via: ['Avenida', 'Calle', 'Jirón', 'Pasaje', 'Carretera', 'Autopista', 'Vía de evitamiento', 'Prolongación'],
    zonas: ['Urbana', 'Urbano marginal', 'Rural'],
    situaciones: ['Citado', 'Detenido', 'Internado', 'Fallecido', 'No habido'],
    rnt: [],
  };
}
