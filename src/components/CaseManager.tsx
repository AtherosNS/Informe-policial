import React from 'react';
import { Copy, Download, FolderOpen, Plus, Trash2, Upload } from 'lucide-react';
import { useSiatStore } from '../store/useSiatStore';
import { exportCaseFile, parseCaseFile, pickTextFile } from '../lib/caseIO';

const caseTitle = (c: { n_informe: string; anio: string; lugar: string; createdAt: string }) =>
  c.n_informe ? `Informe ${c.n_informe}-${c.anio}` : `Caso sin número · ${new Date(c.createdAt).toLocaleDateString('es-PE')}`;

export default function CaseManager() {
  const cases = useSiatStore(s => s.cases);
  const activeId = useSiatStore(s => s.activeId);
  const { createCase, openCase, duplicateCase, deleteCase, importCase } = useSiatStore.getState();
  const [menu, setMenu] = React.useState(false);
  const active = cases.find(c => c.id === activeId);

  const onImport = async () => {
    setMenu(false);
    try {
      const c = parseCaseFile(await pickTextFile('.json,application/json'));
      if (cases.some(x => x.id === c.id) && !confirm('Ya existe un caso con el mismo identificador en este navegador. ¿Reemplazarlo con el archivo importado?')) return;
      importCase(c);
    } catch (e) {
      if ((e as Error).message !== 'Sin archivo') alert((e as Error).message);
    }
  };

  const item = 'w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50';
  return (
    <div className="relative flex items-center gap-2">
      <select className="text-sm border border-slate-300 rounded-md px-2 py-1.5 bg-white max-w-[200px] sm:max-w-[260px]"
        value={activeId ?? ''} onChange={e => openCase(e.target.value)} aria-label="Caso activo">
        {cases.map(c => <option key={c.id} value={c.id}>{caseTitle(c)}</option>)}
      </select>
      <button className="btn-secondary text-xs py-1.5" onClick={createCase} title="Nuevo caso"><Plus size={14} /> Nuevo</button>
      <div className="relative">
        <button className="btn-secondary text-xs py-1.5" onClick={() => setMenu(m => !m)}><FolderOpen size={14} /> Caso</button>
        {menu && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
            <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-50 w-60 py-1">
              <button className={item} onClick={() => { duplicateCase(activeId!); setMenu(false); }}><Copy size={14} /> Duplicar caso</button>
              <button className={item} onClick={() => { if (active) exportCaseFile(active); setMenu(false); }}><Download size={14} /> Exportar caso (JSON)</button>
              <button className={item} onClick={onImport}><Upload size={14} /> Importar caso (JSON)</button>
              <hr className="my-1 border-slate-200" />
              <button className={`${item} text-red-600 hover:bg-red-50`} onClick={() => {
                setMenu(false);
                if (active && confirm(`¿Eliminar "${caseTitle(active)}" de este navegador? No se puede deshacer (exporte un respaldo JSON antes).`)) deleteCase(active.id);
              }}><Trash2 size={14} /> Eliminar este caso</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
