// Ubicaciones del informe donde pueden insertarse campos personalizados.
// depth: sangría del párrafo "Etiqueta: valor"; headingLevel: nivel del título si se inserta como punto nuevo.

export interface Anchor { id: string; label: string; depth: number; headingLevel: number | null }

export const ANCHORS: Anchor[] = [
  { id: 'I', label: 'I. Al final de la transcripción del acta', depth: 0, headingLevel: null },
  { id: 'II.A', label: 'II.A. Situación (al final)', depth: 1, headingLevel: 2 },
  { id: 'II.B', label: 'II.B. Antecedentes (al final)', depth: 1, headingLevel: 2 },
  { id: 'II.C', label: 'II.C. Diligencias efectuadas (al final)', depth: 1, headingLevel: 2 },
  { id: 'II.D', label: 'II.D. Documentos recibidos (al final)', depth: 1, headingLevel: 2 },
  { id: 'III', label: 'III. Unidades de tránsito (nuevo punto al final)', depth: 1, headingLevel: 1 },
  { id: 'IV', label: 'IV. Versiones (nuevo punto al final)', depth: 1, headingLevel: 1 },
  { id: 'V.A', label: 'V.A. Inspección técnico policial (al final)', depth: 2, headingLevel: 2 },
  { id: 'V', label: 'V. Descripción analítica (nuevo punto al final)', depth: 1, headingLevel: 1 },
  { id: 'VI.A', label: 'VI.A. Factor interviniente (al final)', depth: 2, headingLevel: 2 },
  { id: 'VI.B', label: 'VI.B. Infracciones administrativas (al final)', depth: 2, headingLevel: 2 },
  { id: 'VII', label: 'VII. Observaciones (al final)', depth: 0, headingLevel: null },
  { id: 'VIII', label: 'VIII. Anexos (al final)', depth: 0, headingLevel: null },
];
