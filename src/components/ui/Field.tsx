import React from 'react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { fieldDomId, getByPath } from '../../store/paths';
import { OriginType } from '../../types';
import { formatDateToDDMMMAAAA, formatTimeHHMM } from '../../utils/dateUtils';
import OriginBadge from '../OriginBadge';
import InsertDato from './InsertDato';

export type FieldKind = 'text' | 'textarea' | 'date' | 'time' | 'combo';

interface Props {
  path: string;
  label: string;
  kind?: FieldKind;
  options?: string[]; // combo: sugerencias (se permite texto libre)
  placeholder?: string;
  hint?: React.ReactNode;
  rows?: number;
  insertable?: boolean; // muestra "Insertar dato"
  className?: string;
  optional?: boolean;
  after?: React.ReactNode; // acciones junto a la etiqueta
}

/** Salta al campo pedido desde Pendientes / Vista previa. */
export function useFocusTarget(path: string, ref: React.RefObject<HTMLElement | null>) {
  const focusPath = useSiatStore(s => s.focusPath);
  const clearFocus = useSiatStore(s => s.clearFocus);
  React.useEffect(() => {
    if (focusPath !== path || !ref.current) return;
    const el = ref.current;
    let d = el.closest('details');
    while (d) { d.open = true; d = d.parentElement?.closest('details') ?? null; }
    const t = setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
      el.classList.add('ring-4', 'ring-amber-300');
      setTimeout(() => el.classList.remove('ring-4', 'ring-amber-300'), 1600);
      clearFocus();
    }, 60);
    return () => clearTimeout(t);
  }, [focusPath, path, ref, clearFocus]);
}

export default function Field({ path, label, kind = 'text', options, placeholder, hint, rows, insertable, className = '', optional, after }: Props) {
  const c = useActiveCase();
  const setField = useSiatStore(s => s.setField);
  const raw = getByPath(c, path);
  const value = raw === null || raw === undefined ? '' : String(raw);
  const ref = React.useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useFocusTarget(path, ref);

  const origin: OriginType = value ? c.field_origins[path] ?? 'manual' : 'pendiente';
  const snip = c.field_snippets[path];
  const listId = options ? `dl-${fieldDomId(path)}` : undefined;
  const empty = !value.trim();

  const onBlur = () => {
    if (!value) return;
    if (kind === 'date') {
      const f = formatDateToDDMMMAAAA(value);
      if (f !== value) setField(path, f, c.field_origins[path] === 'acta' ? 'acta' : 'manual');
    } else if (kind === 'time') {
      const f = formatTimeHHMM(value);
      if (f !== value) setField(path, f, c.field_origins[path] === 'acta' ? 'acta' : 'manual');
    }
  };

  const cls = `${kind === 'textarea' ? 'field-textarea' : 'field-input'} ${empty && !optional ? 'field-pending' : ''}`;
  return (
    <div className={`mb-3 ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <label htmlFor={fieldDomId(path)} className="field-label mb-0">{label}</label>
        <div className="flex items-center gap-1.5 shrink-0">
          {after}
          {insertable && kind === 'textarea' && <InsertDato targetRef={ref} path={path} />}
          <OriginBadge origin={origin} optional={optional && empty} title={snip ? `Fragmento del acta (confianza ${snip.confidence}):\n${snip.snippet}` : undefined} />
        </div>
      </div>
      {kind === 'textarea' ? (
        <textarea id={fieldDomId(path)} ref={ref} className={cls} rows={rows ?? 4} value={value} placeholder={placeholder}
          onChange={e => setField(path, e.target.value)} />
      ) : (
        <input id={fieldDomId(path)} ref={ref} className={cls} value={value} list={listId} onBlur={onBlur}
          placeholder={placeholder ?? (kind === 'date' ? 'DDMMMAAAA (ej. 08AGO2025)' : kind === 'time' ? 'HH:MM' : undefined)}
          onChange={e => setField(path, e.target.value)} />
      )}
      {listId && (
        <datalist id={listId}>{options!.map(o => <option key={o} value={o} />)}</datalist>
      )}
      {snip && origin === 'acta' && snip.confidence === 'baja' && (
        <p className="text-xs text-red-700 mt-1">Confianza baja: revise contra el acta.</p>
      )}
      {hint && <div className="text-xs text-slate-500 mt-1">{hint}</div>}
    </div>
  );
}

/** Rejilla responsive para campos. */
export function Grid({ cols = 2, children }: { cols?: 1 | 2 | 3 | 4; children: React.ReactNode }) {
  const c = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }[cols];
  return <div className={`grid grid-cols-1 ${c} gap-x-4`}>{children}</div>;
}

export function Card({ title, children, actions, id }: { title: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode; id?: string }) {
  return (
    <section className="section-card" id={id}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-slate-200">
        <h2 className="text-base font-semibold text-siat-800">{title}</h2>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** Bloque plegable (los campos dentro se abren solos al saltar a ellos). */
export function Fold({ title, children, open = false, badge }: { title: React.ReactNode; children: React.ReactNode; open?: boolean; badge?: React.ReactNode }) {
  return (
    <details className="group border border-slate-200 rounded-md mb-3 bg-white" open={open}>
      <summary className="cursor-pointer select-none px-3 py-2 text-sm font-semibold text-slate-700 flex items-center justify-between gap-2 hover:bg-slate-50 rounded-md">
        <span>{title}</span>
        <span className="flex items-center gap-2">{badge}<span className="text-slate-400 group-open:rotate-90 transition-transform">›</span></span>
      </summary>
      <div className="px-3 pt-3 pb-1">{children}</div>
    </details>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'danger' | 'ok'; children: React.ReactNode }) {
  const cls = {
    info: 'bg-blue-50 border-blue-200 text-blue-900',
    warn: 'bg-amber-50 border-amber-200 text-amber-900',
    danger: 'bg-red-50 border-red-200 text-red-900',
    ok: 'bg-green-50 border-green-200 text-green-900',
  }[tone];
  return <div className={`border rounded-md px-3 py-2 text-sm mb-3 ${cls}`}>{children}</div>;
}
