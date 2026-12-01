import React from 'react';
import { FileUp, LoaderCircle, X } from 'lucide-react';
import { PdfProposal, pickPdf } from '../../lib/pdfImport';

interface Props {
  label: string;
  extract: (file: File, progress: (message: string) => void) => Promise<PdfProposal[]>;
  onApply: (items: PdfProposal[]) => void;
}

export default function PdfImportButton({ label, extract, onApply }: Props) {
  const [busy, setBusy] = React.useState(false);
  const [progress, setProgress] = React.useState('');
  const [items, setItems] = React.useState<PdfProposal[] | null>(null);
  const [selected, setSelected] = React.useState<number[]>([]);

  const choose = async () => {
    try {
      const file = await pickPdf();
      if (!file) return;
      setBusy(true); setProgress('Abriendo PDF…');
      const found = await extract(file, setProgress);
      setItems(found); setSelected(found.map((_, i) => i));
    } catch (error) {
      alert((error as Error).message || 'No se pudo leer el PDF.');
    } finally { setBusy(false); setProgress(''); }
  };

  return <>
    <button type="button" className="btn-secondary text-xs" disabled={busy} onClick={choose}>
      {busy ? <LoaderCircle size={13} className="animate-spin" /> : <FileUp size={13} />}{busy ? progress : label}
    </button>
    {items && <div className="fixed inset-0 z-[70] bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col">
        <div className="flex items-start justify-between p-4 border-b"><div><h2 className="font-semibold text-siat-800">Revisar datos extraídos</h2><p className="text-xs text-slate-500 mt-1">Verifique la lectura antes de incorporarla al caso.</p></div><button type="button" className="btn-ghost" aria-label="Cerrar" onClick={() => setItems(null)}><X size={17}/></button></div>
        <div className="p-4 overflow-y-auto space-y-2">
          {items.map((item, i) => <label key={`${item.path}-${i}`} className="flex gap-3 items-start border rounded-md p-2.5 cursor-pointer">
            <input type="checkbox" className="mt-1" checked={selected.includes(i)} onChange={e => setSelected(s => e.target.checked ? [...s, i] : s.filter(x => x !== i))}/>
            <span className="min-w-0"><span className="block text-xs font-semibold text-slate-600">{item.label}</span><span className="block text-sm break-words">{item.value}</span></span>
          </label>)}
        </div>
        <div className="flex justify-end gap-2 p-4 border-t"><button type="button" className="btn-ghost" onClick={() => setItems(null)}>Cancelar</button><button type="button" className="btn-primary" disabled={!selected.length} onClick={() => { onApply(items.filter((_, i) => selected.includes(i))); setItems(null); }}>Aplicar seleccionados</button></div>
      </div>
    </div>}
  </>;
}
