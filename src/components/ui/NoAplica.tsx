import { useActiveCase, useSiatStore } from '../../store/useSiatStore';

/**
 * Casilla "No aplica": oculta un bloque del informe (la numeración se recalcula sola).
 * Sin utId, la clave es del caso; con utId, es de esa unidad.
 */
export default function NoAplica({ k, utId }: { k: string; utId?: string }) {
  const c = useActiveCase();
  const update = useSiatStore(s => s.update);
  const list = utId ? c.unidades.find(u => u.id === utId)?.ocultos ?? [] : c.ocultos;
  const on = list.includes(k);
  const toggle = () => {
    const next = on ? list.filter(x => x !== k) : [...list, k];
    update(cur => (utId
      ? { ...cur, unidades: cur.unidades.map(u => (u.id === utId ? { ...u, ocultos: next } : u)) }
      : { ...cur, ocultos: next }));
  };
  return (
    <label className={`inline-flex items-center gap-1 text-[11px] font-normal cursor-pointer select-none px-1.5 py-0.5 rounded ${on ? 'bg-slate-700 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
      title="Ocultar este punto en el informe">
      <input type="checkbox" className="h-3 w-3" checked={on} onChange={toggle} onClick={e => e.stopPropagation()} />
      No aplica
    </label>
  );
}

export function useHidden(k: string, utId?: string) {
  const c = useActiveCase();
  const list = utId ? c.unidades.find(u => u.id === utId)?.ocultos ?? [] : c.ocultos;
  return list.includes(k);
}
