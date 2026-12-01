import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { useReportFields } from '../../report/useReport';
import { SECTION_LABELS, SectionId } from '../../report/model';
import { validateCaseData } from '../../utils/validationUtils';
import OriginBadge from '../OriginBadge';
import { Card, Notice } from '../ui/Field';

const ORDER: SectionId[] = ['ENC', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'FIRMA'];

export default function SectionPendientes() {
  const c = useActiveCase();
  const goToField = useSiatStore(s => s.goToField);
  const fields = useReportFields();
  const issues = React.useMemo(() => validateCaseData(c), [c]);
  const [soloPend, setSoloPend] = React.useState(true);
  const [verOpc, setVerOpc] = React.useState(false);

  const obligatorios = fields.filter(f => !f.optional);
  const pend = obligatorios.filter(f => !f.filled).length;
  const auto = fields.filter(f => f.filled && c.field_origins[f.path] === 'acta').length;
  const shown = fields.filter(f => (!soloPend || !f.filled) && (verOpc || !f.optional));

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat n={pend} label="Pendientes" cls="text-yellow-700" />
        <Stat n={obligatorios.length - pend} label="Completos" cls="text-green-700" />
        <Stat n={auto} label="Del acta" cls="text-blue-700" />
        <Stat n={issues.filter(i => i.level === 'warning').length} label="Avisos" cls="text-red-700" />
      </div>

      {issues.length > 0 && (
        <Card title="Avisos de validación (no bloquean la exportación)">
          {issues.map(i => (
            <Notice key={i.id} tone={i.level === 'warning' ? 'warn' : 'info'}>
              <span className="flex items-start justify-between gap-2">
                <span>{i.message}</span>
                {i.path && <button className="btn-ghost text-xs py-0 shrink-0" onClick={() => goToField(i.path!)}>Ir al campo <ArrowRight size={12} /></button>}
              </span>
            </Notice>
          ))}
        </Card>
      )}

      <Card title="Datos manuales / pendientes" actions={<>
        <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={soloPend} onChange={e => setSoloPend(e.target.checked)} /> Solo pendientes</label>
        <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={verOpc} onChange={e => setVerOpc(e.target.checked)} /> Incluir opcionales</label>
      </>}>
        <p className="text-xs text-slate-500 mb-3">
          Cada dato del informe con su estado: <strong>Acta</strong> (extraído), <strong>Manual</strong> (digitado), <strong>Calculado</strong> o <strong>Pendiente</strong>.
          Los pendientes pueden completarse aquí o directamente en Word (exportando con «Dejar pendientes marcados»).
        </p>
        {ORDER.map(sec => {
          const all = obligatorios.filter(f => f.section === sec);
          const list = shown.filter(f => f.section === sec);
          if (!list.length) return null;
          const p = all.filter(f => !f.filled).length;
          return (
            <div key={sec} className="mb-4">
              <h3 className="text-sm font-semibold text-siat-800 mb-1 flex items-center gap-2">
                {SECTION_LABELS[sec]}
                <span className={`text-[11px] px-1.5 rounded-full ${p ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>{p ? `${p} pendiente(s)` : 'completo'}</span>
              </h3>
              <ul className="divide-y divide-slate-100 border border-slate-100 rounded">
                {list.map(f => (
                  <li key={f.path} className="flex items-center gap-2 px-2 py-1.5 text-sm">
                    <OriginBadge origin={f.filled ? c.field_origins[f.path] ?? 'manual' : 'pendiente'} optional={f.optional && !f.filled} />
                    <span className="flex-1 min-w-0 truncate">{f.label}</span>
                    <code className="hidden sm:inline text-[11px] text-slate-400">{`{{${f.marker}}}`}</code>
                    <button className="btn-ghost text-xs py-0.5" onClick={() => goToField(f.path)}>Ir <ArrowRight size={12} /></button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {shown.length === 0 && <Notice tone="ok">No hay datos pendientes.</Notice>}
      </Card>
    </div>
  );
}

function Stat({ n, label, cls }: { n: number; label: string; cls: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3 text-center">
      <p className={`text-2xl font-bold ${cls}`}>{n}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
