import { Copy, Plus, Trash2 } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { customPath } from '../../store/paths';
import { CustomField } from '../../types';
import { uid } from '../../lib/idb';
import { ANCHORS } from '../../report/anchors';
import Field, { Card, Notice } from '../ui/Field';

export default function SectionPersonalizados() {
  const c = useActiveCase();
  const update = useSiatStore(s => s.update);
  const set = (id: string, partial: Partial<CustomField>) =>
    update(cur => ({ ...cur, campos_personalizados: cur.campos_personalizados.map(f => (f.id === id ? { ...f, ...partial } : f)) }));
  const add = () => update(cur => {
    const used = new Set(cur.campos_personalizados.map(f => f.marcador));
    let n = 1;
    while (used.has(`CAMPO_${n}`)) n++;
    const f: CustomField = { id: uid(), etiqueta: '', valor: '', ubicacion: 'seccion', ancla: 'VII', modo: 'linea', marcador: `CAMPO_${n}` };
    return { ...cur, campos_personalizados: [...cur.campos_personalizados, f] };
  });

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Card title="Campos personalizados" actions={<button className="btn-primary text-xs" onClick={add}><Plus size={13} /> Nuevo campo</button>}>
        <Notice tone="info">
          Para datos que la plantilla no previó. Elija dónde van en el Word:
          <strong> en una sección</strong> (al final de un punto, como línea «Etiqueta: valor» o como punto nuevo con título) o
          <strong> como marcador</strong> <code>{'{{CAMPO_1}}'}</code> que usted escribe en cualquier texto (análisis, observaciones…).
          Si el valor está vacío, sigue la opción «Dejar pendientes marcados».
        </Notice>
        {c.campos_personalizados.length === 0 && <p className="text-sm text-slate-500">No hay campos personalizados.</p>}
        {c.campos_personalizados.map(f => {
          const usado = f.ubicacion === 'marcador' && JSON.stringify(c).split(`{{${f.marcador}}}`).length > 1;
          return (
            <div key={f.id} className="border border-slate-200 rounded-md p-3 mb-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                <div className="mb-3">
                  <label className="field-label">Etiqueta</label>
                  <input className="field-input" value={f.etiqueta} placeholder="ej. Cámara de videovigilancia" onChange={e => set(f.id, { etiqueta: e.target.value })} />
                </div>
                <div className="mb-3">
                  <label className="field-label">Ubicación en el Word</label>
                  <select className="field-input" value={f.ubicacion} onChange={e => set(f.id, { ubicacion: e.target.value as CustomField['ubicacion'] })}>
                    <option value="seccion">En una sección del informe</option>
                    <option value="marcador">Como marcador que coloco a mano</option>
                  </select>
                </div>
              </div>
              {f.ubicacion === 'seccion' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                  <div className="mb-3">
                    <label className="field-label">Sección</label>
                    <select className="field-input" value={f.ancla} onChange={e => set(f.id, { ancla: e.target.value })}>
                      {ANCHORS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="field-label">Formato</label>
                    <select className="field-input" value={f.modo} onChange={e => set(f.id, { modo: e.target.value as CustomField['modo'] })}>
                      <option value="linea">«Etiqueta: valor» al final del punto</option>
                      <option value="titulo" disabled={ANCHORS.find(a => a.id === f.ancla)?.headingLevel === null}>Punto nuevo con título + párrafo</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                  <label className="field-label mb-0">Marcador</label>
                  <span className="font-mono">{'{{'}</span>
                  <input className="field-input w-40 font-mono py-1" value={f.marcador}
                    onChange={e => set(f.id, { marcador: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })} />
                  <span className="font-mono">{'}}'}</span>
                  <button className="btn-ghost text-xs" onClick={() => navigator.clipboard?.writeText(`{{${f.marcador}}}`)}><Copy size={12} /> Copiar</button>
                  <span className={`text-xs ${usado ? 'text-green-700' : 'text-amber-700'}`}>{usado ? 'Usado en el informe' : 'Aún no aparece en ningún texto'}</span>
                </div>
              )}
              <Field path={customPath(f.id)} label="Valor" kind="textarea" rows={2} />
              <button className="btn-ghost text-xs text-red-600" onClick={() => confirm('¿Eliminar este campo?') && update(cur => ({ ...cur, campos_personalizados: cur.campos_personalizados.filter(x => x.id !== f.id) }))}>
                <Trash2 size={12} /> Eliminar campo
              </button>
            </div>
          );
        })}
      </Card>
    </div>
  );
}
