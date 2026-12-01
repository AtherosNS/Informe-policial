import React from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { fieldDomId, getByPath } from '../../store/paths';
import { useFocusTarget } from './Field';

/** Editor de lista de textos (antecedentes, documentos, anexos, daños, medidas…). */
export default function ListEditor({ path, label, placeholder, addLabel = 'Agregar', multiline }: {
  path: string; label?: string; placeholder?: string; addLabel?: string; multiline?: boolean;
}) {
  const c = useActiveCase();
  const setField = useSiatStore(s => s.setField);
  const items = (getByPath(c, path) as string[] | undefined) ?? [];
  const ref = React.useRef<HTMLButtonElement>(null);
  useFocusTarget(path, ref);

  const set = (next: string[]) => setField(path, next);
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    set(n);
  };

  return (
    <div className="mb-3" id={fieldDomId(path)}>
      {label && <p className="field-label">{label}</p>}
      {items.map((it, i) => (
        <div key={i} className="flex gap-1.5 mb-1.5 items-start">
          <span className="text-xs text-slate-400 w-5 pt-2 text-right">{i + 1}.</span>
          {multiline ? (
            <textarea className="field-textarea min-h-[56px] flex-1" rows={2} value={it} placeholder={placeholder}
              onChange={e => set(items.map((x, k) => (k === i ? e.target.value : x)))} />
          ) : (
            <input className="field-input flex-1" value={it} placeholder={placeholder}
              onChange={e => set(items.map((x, k) => (k === i ? e.target.value : x)))} />
          )}
          <button type="button" className="btn-ghost px-1.5" title="Subir" onClick={() => move(i, -1)}><ArrowUp size={13} /></button>
          <button type="button" className="btn-ghost px-1.5" title="Bajar" onClick={() => move(i, 1)}><ArrowDown size={13} /></button>
          <button type="button" className="btn-ghost px-1.5 text-red-600" title="Quitar" onClick={() => set(items.filter((_, k) => k !== i))}><X size={13} /></button>
        </div>
      ))}
      <button ref={ref} type="button" className="btn-secondary text-xs py-1" onClick={() => set([...items, ''])}>
        <Plus size={13} /> {addLabel}
      </button>
    </div>
  );
}
