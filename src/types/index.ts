// ─────────────────────────────────────────────────────────────────────────────
// Modelo de datos del Informe Policial SIAT.
// Claves estables en snake_case. Los campos de texto vacíos ('') significan
// "pendiente": nunca se rellenan con suposiciones.
// ─────────────────────────────────────────────────────────────────────────────

/** Origen de un dato: extraído del acta, digitado, calculado por la app. Vacío = pendiente. */
export type OriginType = 'acta' | 'pdf' | 'manual' | 'calculado' | 'pendiente';
export type ConfidenceLevel = 'alta' | 'media' | 'baja';
export type UTType = 'vehiculo' | 'motocicleta_menor' | 'peaton' | 'otro';

export interface Ocupante {
  id: string;
  nombres: string;
  edad: string;
  dni: string; // número o "SIN DOCUMENTOS"
  centro_medico: string;
  medico: string;
  cmp: string;
  diagnostico: string;
  traslado_por: string;
  natural_de: string;
  estado_civil: string;
  ocupacion: string;
  domicilio: string;
  grado_instruccion: string;
  declaracion_fecha: string;
  declaracion_hora: string;
  declaracion_recepcionada_por: string;
  declaracion_texto: string;
  cml_nro: string;
  cml_fecha: string;
  cml_conclusiones: string;
}

/** Infracción marcada para una UT. Copia el texto del catálogo RNT al momento de marcarla. */
export interface InfraccionUT {
  id: string;
  rnt_id: string;
  articulo: string;
  titulo: string;
  texto: string;
  explicacion: string; // explicación propia del investigador
}

export interface UnidadTransito {
  id: string;
  numero: number; // 1, 2, 3… (se recalcula al reordenar)
  tipo: UTType;
  fallecido: boolean; // activa necropsia / levantamiento de cadáver
  ocultos: string[]; // claves de bloques marcados "no aplica"

  // ── Vehículo ──
  categoria: string;
  marca: string;
  modelo: string;
  carroceria: string;
  color: string;
  placa: string;
  motor: string;
  vin: string;
  longitud: string;
  altura: string;
  ancho: string;
  via_circulacion: string;
  sentido_circulacion_acta: string; // preliminar, según acta
  sentido_circulacion_definitivo: string;
  origen: string;
  destino: string;
  partida_registral: string;
  tive_datos_adicionales: string;
  propietario: string;
  soat_estado: string;
  soat_vigencia: string;
  soat_nro: string;
  soat_compania: string;
  citv_estado: string;
  citv_vigencia: string;
  citv_nro: string;
  perito: string;
  fecha_peritaje: string;
  lugar_peritaje: string;
  sist_electrico: string;
  sist_frenos: string;
  sist_direccion: string;
  sist_transmision: string;
  sist_suspension: string;
  planta_motriz: string;
  sist_otros: string;
  danos: string[];
  danos_preliminares_acta: string;
  posicion_final: string;
  velocidad: string;
  situacion: string;
  consecuencia_ut: string;

  // ── Conductor / persona (también se usa para el peatón) ──
  nombres: string;
  apellidos: string;
  edad: string;
  fecha_nacimiento: string;
  natural_de: string;
  estado_civil: string;
  ocupacion: string;
  dni: string;
  grado_instruccion: string;
  domicilio: string;
  celular: string;

  declaracion_fecha: string;
  declaracion_hora: string;
  declaracion_recepcionada_por: string;
  declaracion_fiscal_delegado: string;
  declaracion_abogado: string;
  declaracion_abogado_call: string;
  declaracion_con_abogado: boolean;
  declaracion_texto: string;
  version_acta: string; // versión preliminar recogida en el acta (referencia; no se exporta)
  licencia: string;
  dosaje_nro: string;
  dosaje_fecha: string;
  dosaje_unidad: string;
  dosaje_resultado: string;
  toxicologico: string;
  cml_nro: string;
  cml_fecha: string;
  cml_conclusiones: string;
  record_conductor: string;
  protocolo_necropsia: string;
  revision_tecnica: string;
  peritaje_danos: string;
  antecedentes_requisitoria: string;
  ecuanimidad: string;
  lesiones_centro: string;
  lesiones_medico: string;
  lesiones_cmp: string;
  lesiones_diagnostico: string;

  // ── Peatón ──
  peaton_sentido: string;
  peaton_actividad: string;
  peaton_observaciones: string;
  peaton_declaracion_familiar: string;
  peaton_examen_cadaver: string;
  peaton_levantamiento_prendas: string;
  peaton_levantamiento_lesiones: string;
  peaton_certificado_necropsia: string;

  // ── Otro (animal, obstáculo, objeto) ──
  descripcion: string;
  observaciones_otro: string;

  ocupantes: Ocupante[];
  infracciones: InfraccionUT[];
  analisis_especifico: string; // texto libre en Análisis integral
}

export interface Testigo {
  id: string;
  tipo: 'presencial' | 'referencial';
  generales: string;
  aspectos: string;
  entrevista: string;
  declaracion: string;
}

export interface ViaMedida {
  id: string;
  nombre_via: string;
  medidas: string[];
}

/** Campo creado por el usuario para datos que la plantilla no previó. */
export interface CustomField {
  id: string;
  etiqueta: string;
  valor: string;
  /** 'seccion': se inserta en una ubicación del informe. 'marcador': se reemplaza donde el usuario escriba {{MARCADOR}}. */
  ubicacion: 'seccion' | 'marcador';
  ancla: string; // id de ubicación (ver report/anchors.ts)
  modo: 'linea' | 'titulo'; // "Etiqueta: valor" al final del punto, o título + párrafo nuevo
  marcador: string; // sin llaves, ej. CAMPO_1
}

export interface ImagenAdjunta {
  base64: string; // sin prefijo data:
  tipo: 'png' | 'jpg';
  width: number;
  height: number;
  nombre: string;
}

export interface TextosFijos {
  diligencia_itp: string;
  metodo_ingreso: string;
  perennizacion: string;
  zona_conflicto_considerar: string[];
  integral_considerar: string[];
}

export interface CaseData {
  id: string;
  createdAt: string;
  updatedAt: string;

  // Caso
  n_informe: string;
  anio: string;
  fiscal: string;
  cargo_fiscal: string;
  oficio_fiscal: string;
  fecha_informe: string;
  instructor: string;
  acta_transcripcion: string;
  fecha_termino_acta: string; // referencia (no se exporta)
  hora_termino_acta: string;

  // Accidente
  clase_accidente: string; // SIEMPRE manual
  consecuencia: string;
  lugar: string;
  jurisdiccion: string;
  clase_via: string;
  zona: string;
  fecha_accidente: string;
  hora_accidente: string;
  fecha_comunicacion: string;
  hora_comunicacion: string;
  fecha_intervencion: string;
  hora_intervencion: string;

  antecedentes_extra: string[];
  diligencias_extra: string[];
  documentos_recibidos: string[];

  unidades: UnidadTransito[];

  efectivo_policial: { generales: string; declaracion: string; observaciones: string };
  testigos: Testigo[];

  // ITP
  instructor_itp: string;
  delegacion_itp: string;
  participantes_itp: string;
  observaciones_itp: string;
  llegada_escena: string;
  via_configuracion: string;
  via_material: string;
  via_dispositivos: string;
  via_ordenamiento: string;
  via_maniobrabilidad: string;
  via_iluminacion: string;
  via_visibilidad: string;
  via_intensidad: string;
  via_fluidez: string;
  vias_medidas: ViaMedida[];
  clima: string;
  punto_referencia: string;
  croquis_imagen: ImagenAdjunta | null;
  evid_biologica: string;
  evid_material: string;
  evid_fisica: string;
  zona_impacto: string;
  zona_despiste: string;
  zona_volcadura: string;
  zona_caida: string;

  // Análisis (texto libre del investigador)
  analisis_danos: string;
  analisis_lesiones: string;
  analisis_danos_lesiones: string;
  analisis_evidencias: string;
  analisis_via: string;
  conclusion_versiones: string;
  analisis_derecho_paso: string;
  otros_analisis: string;
  dinamica_impacto: string;
  factor_determinante: string;
  factor_predominante: string;
  factor_contributivo: string;
  observaciones: string;
  anexos: string[];

  textos_fijos: TextosFijos;
  campos_personalizados: CustomField[];
  /** Bloques del caso marcados "no aplica" (ej. 'zona_despiste'). */
  ocultos: string[];
  dejar_pendientes_marcados: boolean;

  // Procedencia de cada dato (clave = ruta de campo, ver store/paths.ts)
  field_origins: Record<string, OriginType>;
  field_snippets: Record<string, { snippet: string; confidence: ConfidenceLevel }>;
  /** Valor original propuesto por el acta (para avisar discrepancias, ej. DNI). */
  acta_values: Record<string, string>;

  // Última revisión del acta
  propuestas: ParsedProposal[];
  propuestas_texto: string; // texto analizado (los offsets se refieren a él)
  pistas_clase_accidente: string[];
}

// ─── Propuestas del parser ───────────────────────────────────────────────────

export interface ProposalCandidate {
  value: string;
  snippet: string;
  start: number;
  end: number;
}

export type ProposalTarget =
  | { scope: 'caso'; key: string }
  | { scope: 'ut'; utIndex: number; key: string }
  | { scope: 'ocupante'; utIndex: number }
  | { scope: 'lista'; key: 'documentos_recibidos' }
  | { scope: 'flag_fallecido'; utIndex: number };

export interface ParsedProposal {
  id: string;
  target: ProposalTarget;
  label: string;
  value: string; // para ocupantes: JSON de Ocupante sin id
  snippet: string;
  start: number;
  end: number;
  confidence: ConfidenceLevel;
  candidates?: ProposalCandidate[]; // ambigüedad: el usuario elige
  status: 'pendiente' | 'aceptado' | 'descartado';
}

// ─── Configuración y catálogos (globales, no por caso) ───────────────────────

export interface Settings {
  encabezado: [string, string, string];
  escudo: ImagenAdjunta | null; // null = escudo por defecto de la plantilla
  usar_escudo: boolean;
  titulo_seccion: string;
  sufijo_informe: string; // "SIAT-COM.BELL-T."
  dependencia: string; // "CPNP Bellavista" (textos fijos)
  ciudad_firma: string; // "La Esperanza"
}

export interface InfraccionRNTItem {
  id: string;
  articulo: string;
  titulo: string;
  texto: string;
}

export interface Catalogos {
  clases_accidente: string[];
  consecuencias: string[];
  categorias: string[];
  carrocerias: string[];
  grados_instruccion: string[];
  estados_civiles: string[];
  clases_via: string[];
  zonas: string[];
  situaciones: string[];
  rnt: InfraccionRNTItem[];
}

export type CatalogoListaKey = Exclude<keyof Catalogos, 'rnt'>;
