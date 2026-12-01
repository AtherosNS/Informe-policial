import { Plus, Trash2 } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { testigoPath, utPath } from '../../store/paths';
import { newTestigo } from '../../store/defaults';
import { displayName } from '../../utils/nameUtils';
import Field, { Card, Grid, Notice } from '../ui/Field';
import NoAplica from '../ui/NoAplica';

export default function SectionVersiones() {
  const c = useActiveCase();
  const update = useSiatStore(s => s.update);
  const personas = c.unidades.filter(u => u.tipo !== 'otro');

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Card title="IV. Declaraciones de conductores y peatones">
        {personas.length === 0 && <Notice tone="warn">Agregue unidades en III. Unidades de tránsito.</Notice>}
        {personas.map(u => (
          <div key={u.id} className="border border-slate-200 rounded-md p-3 mb-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold text-siat-800">
                UT-{u.numero} · {u.tipo === 'peaton' ? 'Peatón' : 'Conductor'} {displayName(u.nombres, u.apellidos) || <em className="text-slate-400 font-normal">sin nombre</em>}
              </h3>
              <NoAplica k="declaracion" utId={u.id} />
            </div>
            {u.tipo === 'peaton' && u.fallecido ? (
              <p className="text-xs text-slate-500">Peatón fallecido: registre la declaración del familiar en III. Unidades de tránsito.</p>
            ) : (
              <>
                <Grid cols={3}>
                  <Field path={utPath(u.id, 'declaracion_fecha')} label="Fecha de la declaración" kind="date" />
                  <Field path={utPath(u.id, 'declaracion_hora')} label="Hora" kind="time" />
                  <Field path={utPath(u.id, 'declaracion_recepcionada_por')} label="Recepcionada por" />
                </Grid>
                <Grid cols={3}>
                  <Field path={utPath(u.id, 'declaracion_fiscal_delegado')} label="Por delegación del fiscal" placeholder="Nombre y cargo del fiscal" />
                  <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={u.declaracion_con_abogado} onChange={e => useSiatStore.getState().setField(utPath(u.id, 'declaracion_con_abogado'), e.target.checked)} /> Acompañado de abogado defensor</label>
                  {u.declaracion_con_abogado && <><Field path={utPath(u.id, 'declaracion_abogado')} label="Abogado defensor" /><Field path={utPath(u.id, 'declaracion_abogado_call')} label="CALL N.º" /></>}
                </Grid>
                <Field path={utPath(u.id, 'declaracion_texto')} label="Texto de la declaración (se cita en V. Análisis de versión)" kind="textarea" rows={4} />
                {u.version_acta && (
                  <div className="text-xs bg-slate-50 border border-slate-200 rounded p-2">
                    <span className="font-semibold text-slate-600">Versión preliminar según acta (referencia, no se exporta): </span>{u.version_acta}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
        {c.unidades.flatMap(u => u.ocupantes.map(o => <div key={o.id} className="border border-slate-200 rounded-md p-3 mb-3"><h3 className="text-sm font-semibold mb-2">Declaración de ocupante · UT-{u.numero} · {o.nombres || 'sin nombre'}</h3><Grid cols={3}><Field path={`o.${u.id}.${o.id}.declaracion_fecha`} label="Fecha" kind="date" optional/><Field path={`o.${u.id}.${o.id}.declaracion_hora`} label="Hora" kind="time" optional/><Field path={`o.${u.id}.${o.id}.declaracion_recepcionada_por`} label="Recepcionada por" optional/></Grid><Field path={`o.${u.id}.${o.id}.declaracion_texto`} label="Declaración" kind="textarea" rows={3} optional/></div>))}
      </Card>

      <Card title="Efectivo policial interviniente" actions={<NoAplica k="efectivo" />}>
        <Field path="c.efectivo_policial.generales" label="Generales de Ley" kind="textarea" rows={2} />
        <Field path="c.efectivo_policial.declaracion" label="Declaración" kind="textarea" rows={4} />
        <Field path="c.efectivo_policial.observaciones" label="Observaciones" kind="textarea" rows={2} optional />
      </Card>

      <Card title={`Testigos (${c.testigos.length})`} actions={<>
        <button className="btn-secondary text-xs" onClick={() => update(cur => ({ ...cur, testigos: [...cur.testigos, newTestigo('presencial')] }))}><Plus size={13} /> Testigo presencial</button>
        <button className="btn-secondary text-xs" onClick={() => update(cur => ({ ...cur, testigos: [...cur.testigos, newTestigo('referencial')] }))}><Plus size={13} /> Testigo referencial</button>
      </>}>
        {c.testigos.length === 0 && <p className="text-sm text-slate-500">Sin testigos. Si no hay, el informe omite este punto.</p>}
        {c.testigos.map((t, i) => (
          <div key={t.id} className="border border-slate-200 rounded-md p-3 mb-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">Testigo {i + 1}</span>
                <select className="field-input py-0.5 w-auto text-xs" value={t.tipo}
                  onChange={e => update(cur => ({ ...cur, testigos: cur.testigos.map(x => (x.id === t.id ? { ...x, tipo: e.target.value as typeof t.tipo } : x)) }))}>
                  <option value="presencial">Presencial</option>
                  <option value="referencial">Referencial</option>
                </select>
              </div>
              <button className="btn-ghost text-red-600 px-1.5" onClick={() => confirm('¿Quitar este testigo?') && update(cur => ({ ...cur, testigos: cur.testigos.filter(x => x.id !== t.id) }))}><Trash2 size={14} /></button>
            </div>
            <Field path={testigoPath(t.id, 'generales')} label="Generales de Ley" kind="textarea" rows={2} />
            <Field path={testigoPath(t.id, 'aspectos')} label="Aspectos de testificación" kind="textarea" rows={2} />
            <Field path={testigoPath(t.id, 'entrevista')} label="Entrevista" kind="textarea" rows={2} optional />
            <Field path={testigoPath(t.id, 'declaracion')} label="Declaración" kind="textarea" rows={3} />
          </div>
        ))}
      </Card>
    </div>
  );
}
