import React from 'react';
import {
  FileText, Database, Truck, Users, BarChart2, CheckSquare, MessageSquare, ClipboardList, Eye,
  Settings, BookOpen, PlusSquare, X,
} from 'lucide-react';
import { useActiveCase, useSiatStore } from '../store/useSiatStore';
import { completeness, NAV_TO_REPORT, useReportFields } from '../report/useReport';
import { validateCaseData } from '../utils/validationUtils';

const MAIN = [
  { id: 'acta', label: 'I. Acta de intervención', icon: FileText },
  { id: 'datos', label: 'II. Datos de la intervención', icon: Database },
  { id: 'unidades', label: 'III. Unidades de tránsito', icon: Truck },
  { id: 'versiones', label: 'IV. Versiones', icon: Users },
  { id: 'analitica', label: 'V. Descripción analítica', icon: BarChart2 },
  { id: 'conclusiones', label: 'VI. Conclusiones', icon: CheckSquare },
  { id: 'obs_anexos', label: 'VII. Observaciones · VIII. Anexos', icon: MessageSquare },
];
const TOOLS = [
  { id: 'personalizados', label: 'Campos personalizados', icon: PlusSquare },
  { id: 'pendientes', label: 'Pendientes', icon: ClipboardList },
  { id: 'exportar', label: 'Vista previa / Exportar', icon: Eye },
];
const CONFIG = [
  { id: 'catalogos', label: 'Catálogos (RNT, listas)', icon: BookOpen },
  { id: 'config', label: 'Configuración', icon: Settings },
];

const STATE_ICON = { full: '✔', partial: '●', empty: '○' };
const STATE_CLS = { full: 'text-green-600', partial: 'text-amber-500', empty: 'text-slate-400' };
const STATE_TITLE = { full: 'Completo', partial: 'Parcial', empty: 'Vacío' };

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const active = useSiatStore(s => s.activeSection);
  const goTo = useSiatStore(s => s.goTo);
  const c = useActiveCase();
  const fields = useReportFields();
  const pending = fields.filter(f => !f.filled && !f.optional).length;
  const warnings = React.useMemo(() => validateCaseData(c).filter(i => i.level === 'warning').length, [c]);

  const Item = ({ id, label, icon: Icon, right }: { id: string; label: string; icon: typeof FileText; right?: React.ReactNode }) => (
    <button onClick={() => goTo(id)} className={`w-full text-left nav-item ${active === id ? 'nav-item-active' : 'nav-item-inactive'}`}>
      <Icon size={15} className="shrink-0" />
      <span className="flex-1 text-xs leading-tight">{label}</span>
      {right}
    </button>
  );

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={onClose} />}
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-y-auto transition-transform ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
          <div className="w-8 h-8 bg-siat-700 rounded flex items-center justify-center"><span className="text-white text-[10px] font-bold">SIAT</span></div>
          <div className="flex-1">
            <p className="text-xs font-bold text-siat-800 leading-tight">Informe Policial</p>
            <p className="text-[11px] text-slate-500 leading-tight">Investigación de accidentes</p>
          </div>
          <button className="btn-ghost px-1.5 lg:hidden" onClick={onClose} aria-label="Cerrar menú"><X size={16} /></button>
        </div>
        <nav className="flex-1 px-3 py-3 space-y-0.5">
          {MAIN.map(s => {
            const secs = NAV_TO_REPORT[s.id];
            const st = completeness(fields, secs);
            return (
              <Item key={s.id} {...s} right={
                <span className={`text-xs ${active === s.id ? 'text-white' : STATE_CLS[st.state]}`} title={`${STATE_TITLE[st.state]} (${st.filled}/${st.total})`}>
                  {STATE_ICON[st.state]}
                </span>
              } />
            );
          })}
          <div className="pt-3 mt-2 border-t border-slate-100" />
          {TOOLS.map(s => (
            <Item key={s.id} {...s} right={s.id === 'pendientes' ? (
              <span className="flex gap-1">
                {pending > 0 && <span className="text-[11px] px-1.5 rounded-full bg-yellow-100 text-yellow-800 font-medium" title="Datos pendientes">{pending}</span>}
                {warnings > 0 && <span className="text-[11px] px-1.5 rounded-full bg-red-100 text-red-700 font-medium" title="Avisos de validación">{warnings}</span>}
              </span>
            ) : undefined} />
          ))}
          <div className="pt-3 mt-2 border-t border-slate-100" />
          {CONFIG.map(s => <Item key={s.id} {...s} />)}
        </nav>
        <div className="px-4 py-3 border-t border-slate-200 text-[11px] text-slate-500 space-y-0.5">
          <p><span className="text-green-600">✔</span> completo · <span className="text-amber-500">●</span> parcial · ○ vacío</p>
          <p>Ningún dato sale de este equipo.</p>
        </div>
      </aside>
    </>
  );
}
