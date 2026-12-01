import { OriginType } from '../types';

const LABELS: Record<OriginType, string> = { acta: 'Acta', pdf: 'PDF revisado', manual: 'Manual', calculado: 'Calculado', pendiente: 'Pendiente' };
const CLASSES: Record<OriginType, string> = {
  acta: 'badge-acta', pdf: 'badge-acta', manual: 'badge-manual', calculado: 'badge-calculado', pendiente: 'badge-pendiente',
};

/** Insignia de origen del dato: Acta (azul), Manual (neutro), Calculado (gris), Pendiente (amarillo). */
export default function OriginBadge({ origin, optional, title }: { origin: OriginType; optional?: boolean; title?: string }) {
  if (optional && origin === 'pendiente') return <span className="badge-manual opacity-70">Opcional</span>;
  return <span className={`${CLASSES[origin]} ${title ? 'cursor-help underline decoration-dotted' : ''}`} title={title}>{LABELS[origin]}</span>;
}
