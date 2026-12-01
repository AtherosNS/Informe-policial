import React from 'react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { fieldDomId, utPath } from '../../store/paths';
import { InfraccionUT, UnidadTransito } from '../../types';
import { uid } from '../../lib/idb';
import { displayName } from '../../utils/nameUtils';
import { validateCaseData } from '../../utils/validationUtils';
import Field, { Card, Notice, useFocusTarget } from '../ui/Field';
import NoAplica from '../ui/NoAplica';

export default function SectionConclusiones() {
  const c = useActiveCase();
  const rnt = useSiatStore(s => s.catalogos.rnt);
  const goTo = useSiatStore(s => s.goTo);
  const avisos = React.useMemo(() => validateCaseData(c).filter(i => i.id.startsWith('lic-')), [c]);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Card title="VI.A. Factor interviniente">
        <Notice tone="info">Los factores e infracciones los determina y redacta el investigador. La app no propone conclusiones.</Notice>
        <Field path="c.factor_determinante" label="Factor determinante" kind="textarea" rows={4} insertable after={<NoAplica k="factor_determinante" />} />
        <Field path="c.factor_predominante" label="Factor predominante" kind="textarea" rows={3} insertable after={<NoAplica k="factor_predominante" />} />
        <Field path="c.factor_contributivo" label="Factor contributivo" kind="textarea" rows={3} insertable after={<NoAplica k="factor_contributivo" />} />
      </Card>

      <Card title="VI.B. Infracciones administrativas (RNT)">
        {avisos.map(a => <Notice key={a.id} tone="warn">{a.message}</Notice>)}
        {rnt.length === 0 && (
          <Notice tone="warn">
            El catálogo del RNT está vacío. Regístrelo una vez (artículo, título y texto oficial) en{' '}
            <button className="underline font-medium" onClick={() => goTo('catalogos')}>Catálogos</button>; la app no incluye texto legal de memoria.
          </Notice>
        )}
        {c.unidades.filter(u => u.tipo !== 'otro').map(u => <InfraccionesUT key={u.id} u={u} />)}
      </Card>
    </div>
  );
}

function InfraccionesUT({ u }: { u: UnidadTransito }) {
  const rnt = useSiatStore(s => s.catalogos.rnt);
  const update = useSiatStore(s => s.update);
  const [q, setQ] = React.useState('');
  const ref = React.useRef<HTMLDivElement>(null);
  useFocusTarget(utPath(u.id, 'infracciones'), ref);

  const setInf = (fn: (l: InfraccionUT[]) => InfraccionUT[]) =>
    update(cur => ({ ...cur, unidades: cur.unidades.map(x => (x.id === u.id ? { ...x, infracciones: fn(x.infracciones) } : x)) }));
  const marked = new Set(u.infracciones.map(i => i.rnt_id));
  const filtered = rnt.filter(r => !q || `${r.articulo} ${r.titulo} ${r.texto}`.toLowerCase().includes(q.toLowerCase()));

  const toggle = (id: string) => {
    if (marked.has(id)) setInf(l => l.filter(i => i.rnt_id !== id));
    else {
      const r = rnt.find(x => x.id === id)!;
      setInf(l => [...l, { id: uid(), rnt_id: r.id, articulo: r.articulo, titulo: r.titulo, texto: r.texto, explicacion: '' }]);
    }
  };

  return (
    <div ref={ref} tabIndex={-1} id={fieldDomId(utPath(u.id, 'infracciones'))} className="border border-slate-200 rounded-md p-3 mb-3 outline-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-semibold text-siat-800">
          UT-{u.numero} · {u.tipo === 'peaton' ? 'Peatón' : u.placa || 'sin placa'} — {displayName(u.nombres, u.apellidos) || 'sin nombre'}
        </h3>
        <NoAplica k="infracciones" utId={u.id} />
      </div>
      {rnt.length > 0 && (
        <>
          <input className="field-input mb-2 py-1" placeholder="Buscar artículo o texto…" value={q} onChange={e => setQ(e.target.value)} />
          <div className="max-h-48 overflow-y-auto border border-slate-100 rounded mb-2">
            {filtered.map(r => (
              <label key={r.id} className="flex items-start gap-2 px-2 py-1 text-xs hover:bg-slate-50 cursor-pointer">
                <input type="checkbox" className="mt-0.5" checked={marked.has(r.id)} onChange={() => toggle(r.id)} />
                <span><strong>Art. {r.articulo}</strong>{r.titulo && ` – ${r.titulo}`}<span className="text-slate-500"> {r.texto.slice(0, 140)}{r.texto.length > 140 && '…'}</span></span>
              </label>
            ))}
          </div>
        </>
      )}
      {u.infracciones.map(inf => (
        <div key={inf.id} className="bg-slate-50 rounded p-2 mb-2">
          <p className="text-xs mb-1"><strong>Art. {inf.articulo}</strong>{inf.titulo && ` – ${inf.titulo}`}</p>
          <textarea className="field-textarea min-h-[50px]" rows={2} placeholder="Explicación propia (opcional), ej. «al aproximarse a 70 km/h…»"
            value={inf.explicacion} onChange={e => setInf(l => l.map(x => (x.id === inf.id ? { ...x, explicacion: e.target.value } : x)))} />
        </div>
      ))}
      {u.infracciones.length === 0 && <p className="text-xs text-amber-700">Sin infracciones marcadas (queda pendiente).</p>}
    </div>
  );
}
