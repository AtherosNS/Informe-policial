import React from 'react';
import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { useSiatStore } from '../../store/useSiatStore';
import { CatalogoListaKey, InfraccionRNTItem } from '../../types';
import { defaultCatalogos } from '../../store/defaults';
import { exportCatalogFile, parseCatalogFile, pickTextFile } from '../../lib/caseIO';
import { uid } from '../../lib/idb';
import { Card, Notice } from '../ui/Field';

const LISTAS: [CatalogoListaKey, string][] = [
  ['clases_accidente', 'Clases de accidente'], ['consecuencias', 'Consecuencias'], ['categorias', 'Categorías vehiculares'],
  ['carrocerias', 'Carrocerías / clases de vehículo'], ['grados_instruccion', 'Grados de instrucción'], ['estados_civiles', 'Estados civiles'],
  ['clases_via', 'Clases de vía'], ['zonas', 'Zonas'], ['situaciones', 'Situación (citado, detenido…)'],
];

export default function SectionCatalogos() {
  const cat = useSiatStore(s => s.catalogos);
  const updateCatalogos = useSiatStore(s => s.updateCatalogos);

  const importar = async () => {
    try {
      const data = parseCatalogFile(await pickTextFile('.json,application/json'));
      if (data.rnt && cat.rnt.length && !confirm(`Se importarán ${data.rnt.length} infracciones RNT. ¿Reemplazar las ${cat.rnt.length} actuales?`)) delete data.rnt;
      updateCatalogos(data);
    } catch (e) {
      if ((e as Error).message !== 'Sin archivo') alert((e as Error).message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <Card title="Catálogos" actions={<>
        <button className="btn-secondary text-xs" onClick={() => exportCatalogFile(cat)}><Download size={13} /> Exportar JSON</button>
        <button className="btn-secondary text-xs" onClick={importar}><Upload size={13} /> Importar JSON</button>
      </>}>
        <p className="text-xs text-slate-500">Se guardan en este navegador y valen para todos los casos. Exporte el JSON para llevarlos a otro equipo.</p>
      </Card>

      <RntEditor />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {LISTAS.map(([k, l]) => (
          <Card key={k} title={l} actions={<button className="btn-ghost text-xs" onClick={() => confirm('¿Restaurar la lista sugerida?') && updateCatalogos({ [k]: defaultCatalogos()[k] })}>Restaurar</button>}>
            <ChipList items={cat[k]} onChange={v => updateCatalogos({ [k]: v })} />
          </Card>
        ))}
      </div>
    </div>
  );
}

function ChipList({ items, onChange }: { items: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = React.useState('');
  const add = () => { const t = v.trim(); if (t && !items.includes(t)) onChange([...items, t]); setV(''); };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {items.map((it, i) => (
          <span key={i} className="inline-flex items-center gap-1 bg-slate-100 rounded px-2 py-0.5 text-xs">
            <input className="bg-transparent w-auto outline-none" size={Math.max(4, it.length)} value={it}
              onChange={e => onChange(items.map((x, k) => (k === i ? e.target.value : x)))} />
            <button onClick={() => onChange(items.filter((_, k) => k !== i))} title="Quitar"><X size={11} /></button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input className="field-input py-1" value={v} placeholder="Nuevo valor…" onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
        <button className="btn-secondary text-xs" onClick={add}><Plus size={13} /></button>
      </div>
    </div>
  );
}

function RntEditor() {
  const rnt = useSiatStore(s => s.catalogos.rnt);
  const updateCatalogos = useSiatStore(s => s.updateCatalogos);
  const set = (next: InfraccionRNTItem[]) => updateCatalogos({ rnt: next });
  const upd = (id: string, partial: Partial<InfraccionRNTItem>) => set(rnt.map(r => (r.id === id ? { ...r, ...partial } : r)));
  return (
    <Card title={`Infracciones del Reglamento Nacional de Tránsito (${rnt.length})`}
      actions={<button className="btn-primary text-xs" onClick={() => set([...rnt, { id: uid(), articulo: '', titulo: '', texto: '' }])}><Plus size={13} /> Agregar infracción</button>}>
      <Notice tone="warn">
        La app <strong>no trae texto legal</strong>. Copie el artículo, título y texto oficial del RNT vigente. Se registra una vez y se reutiliza en todos los casos.
        También puede importar un JSON con <code>[{'{'}"articulo": "…", "titulo": "…", "texto": "…"{'}'}]</code>.
      </Notice>
      {rnt.length === 0 && <p className="text-sm text-slate-500">Catálogo vacío.</p>}
      {rnt.map(r => (
        <div key={r.id} className="border border-slate-200 rounded-md p-2 mb-2">
          <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 mb-2">
            <input className="field-input py-1" placeholder="Artículo / código" value={r.articulo} onChange={e => upd(r.id, { articulo: e.target.value })} />
            <input className="field-input py-1" placeholder="Título" value={r.titulo} onChange={e => upd(r.id, { titulo: e.target.value })} />
            <button className="btn-ghost text-red-600 px-1.5" onClick={() => confirm('¿Quitar esta infracción del catálogo?') && set(rnt.filter(x => x.id !== r.id))}><Trash2 size={14} /></button>
          </div>
          <textarea className="field-textarea min-h-[56px]" rows={2} placeholder="Texto oficial" value={r.texto} onChange={e => upd(r.id, { texto: e.target.value })} />
        </div>
      ))}
    </Card>
  );
}
