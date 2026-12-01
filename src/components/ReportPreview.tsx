import React from 'react';
import { useActiveCase, useSiatStore } from '../store/useSiatStore';
import { getByPath } from '../store/paths';
import { computeNumbering, RBlock, Run } from '../report/model';
import { ESCUDO_DEFAULT } from '../assets/escudoDefault';

// 1 px = 15 twips (96 ppp). Mismas sangrías que el .docx.
const px = (tw: number) => tw / 15;
const INDENT = [567, 1021, 1475, 1929, 2383];
const LEVEL = [[567, 567], [1021, 454], [1475, 454], [1929, 454], [2383, 454]];
const BULLET = [850, 1304, 1758, 2212, 2666];
const ALIGN = { both: 'justify', left: 'left', center: 'center', right: 'right' } as const;

export default function ReportPreview({ blocks }: { blocks: RBlock[] }) {
  const s = useSiatStore(st => st.settings);
  const nums = React.useMemo(() => computeNumbering(blocks), [blocks]);
  const [editing, setEditing] = React.useState<string | null>(null);
  const escudo = s.escudo ?? { ...ESCUDO_DEFAULT, tipo: 'png' as const };
  const shownEditor = new Set<string>();

  const editablePath = (runs: Run[]) => runs.find(r => r.free && r.path)?.path;

  /** Si el párrafo es un texto libre en edición, lo reemplaza por el editor (una sola vez por campo). */
  const content = (runs: Run[], key: string) => {
    const p = editablePath(runs);
    if (p && editing === p) {
      if (shownEditor.has(p)) return null;
      shownEditor.add(p);
      return <InlineEditor key={key} path={p} onDone={() => setEditing(null)} />;
    }
    return <Runs runs={runs} onEdit={setEditing} />;
  };

  return (
    <div className="overflow-x-auto bg-slate-200 rounded-md p-2 sm:p-4">
      <div className="bg-white shadow mx-auto text-black" style={{
        width: px(11906), minHeight: px(16838), padding: `${px(709)}px ${px(1134)}px ${px(1134)}px ${px(1985)}px`,
        fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '12pt', lineHeight: 1.04,
      }}>
        <div style={{ width: px(3200), marginBottom: 24, textAlign: 'center' }}>
          {s.usar_escudo && <img src={`data:image/${escudo.tipo === 'jpg' ? 'jpeg' : 'png'};base64,${escudo.base64}`} alt="" style={{ width: 44, height: 50, display: 'inline-block' }} />}
          {s.encabezado.filter(Boolean).map((l, i) => <div key={i} style={{ fontSize: '7pt', fontWeight: 700, lineHeight: 1.15 }}>{l}</div>)}
        </div>
        {blocks.map((b, i) => {
          const key = String(i);
          switch (b.k) {
            case 'heading': {
              const [left, hang] = LEVEL[b.level];
              const body = content(b.runs, key);
              if (!body) return null;
              return (
                <div key={key} style={{ display: 'flex', marginLeft: px(left - hang), marginTop: b.level === 0 ? px(200) : px(120), marginBottom: px(60), fontWeight: 700 }}>
                  <span style={{ width: px(hang), flexShrink: 0 }}>{nums.get(key)}</span>
                  <span style={{ textDecoration: 'underline' }}>{body}</span>
                </div>
              );
            }
            case 'item': {
              const [left, hang] = LEVEL[b.level];
              const body = content(b.runs, key);
              if (!body) return null;
              return (
                <div key={key} style={{ display: 'flex', marginLeft: px(left - hang), marginBottom: px(60), textAlign: ALIGN[b.align ?? 'both'] }}>
                  <span style={{ width: px(hang), flexShrink: 0, fontWeight: b.level <= 1 ? 700 : 400 }}>{nums.get(key)}</span>
                  <span style={{ flex: 1 }}>{body}</span>
                </div>
              );
            }
            case 'bullet': {
              const left = BULLET[b.level];
              const body = content(b.runs, key);
              if (!body) return null;
              return (
                <div key={key} style={{ display: 'flex', marginLeft: px(left - 283), marginBottom: px(40), textAlign: 'justify' }}>
                  <span style={{ width: px(283), flexShrink: 0 }}>•</span><span style={{ flex: 1 }}>{body}</span>
                </div>
              );
            }
            case 'para': {
              const body = content(b.runs, key);
              if (!body) return null;
              return (
                <p key={key} style={{
                  marginLeft: px(INDENT[b.depth] ?? 0), marginTop: px(b.before ?? 0), marginBottom: px(b.after ?? 80),
                  textAlign: ALIGN[b.align ?? 'both'], fontWeight: b.bold ? 700 : undefined, textDecoration: b.underline ? 'underline' : undefined,
                }}>{body}</p>
              );
            }
            case 'kvtable': {
              const sit = b.variant === 'situacion';
              const cols = sit ? [3000, 340, 4426] : [1700, 340, 6747];
              return (
                <div key={key} style={{ marginLeft: sit ? px(1021) : 0, marginBottom: 6 }}>
                  {b.rows.map((r, j) => (
                    <div key={j} style={{ display: 'grid', gridTemplateColumns: cols.map(c => `${px(c)}px`).join(' ') }}>
                      <div style={{ display: 'flex', fontWeight: sit ? 400 : 700 }}>
                        {r.numbered && <span style={{ width: px(454), flexShrink: 0 }}>{nums.get(`${key}:${j}`)}</span>}
                        <span>{r.label}</span>
                      </div>
                      <div style={{ textAlign: 'center' }}>:</div>
                      <div>{r.cells.map((cl, k) => (
                        <p key={k} style={{ marginBottom: px(40), textAlign: ALIGN[cl.align ?? 'both'] }}>
                          <Runs runs={cl.runs} onEdit={setEditing} />
                        </p>
                      ))}</div>
                    </div>
                  ))}
                </div>
              );
            }
            case 'rule':
              return <hr key={key} style={{ borderTop: '1px solid #000', margin: `${px(60)}px 0 ${px(120)}px` }} />;
            case 'spacer':
              return <div key={key} style={{ height: '1.2em' }} />;
            case 'image':
              return (
                <div key={key} style={{ marginLeft: px(INDENT[b.depth]), textAlign: 'center', marginBottom: px(80) }}>
                  <img src={`data:image/${b.image.tipo === 'jpg' ? 'jpeg' : 'png'};base64,${b.image.base64}`} alt="Croquis" style={{ maxWidth: b.maxWidthPx, maxHeight: 620, display: 'inline-block' }} />
                </div>
              );
          }
          return null;
        })}
        <p style={{ textAlign: 'center', color: '#7F7F7F', fontSize: '8pt', marginTop: 32 }}>Página X de Y (Word la calcula al abrir)</p>
      </div>
    </div>
  );
}

function Runs({ runs, onEdit }: { runs: Run[]; onEdit: (p: string) => void }) {
  const goToField = useSiatStore(s => s.goToField);
  return (
    <>
      {runs.map((r, i) => {
        const style: React.CSSProperties = { fontWeight: r.bold ? 700 : undefined, textDecoration: r.underline ? 'underline' : undefined };
        if (r.pending) {
          return (
            <button key={i} type="button" style={style}
              className="bg-yellow-300 hover:bg-yellow-400 rounded-sm px-0.5 cursor-pointer"
              title={r.free ? 'Clic para redactar aquí' : 'Ir al campo'}
              onClick={() => (r.free && r.path ? onEdit(r.path) : r.path && goToField(r.path))}>{r.text}</button>
          );
        }
        if (r.free && r.path) {
          return <span key={i} style={style} className="cursor-text hover:bg-blue-50 hover:underline hover:decoration-dotted" title="Clic para editar" onClick={() => onEdit(r.path!)}>{r.text}</span>;
        }
        return <span key={i} style={style}>{r.text}</span>;
      })}
    </>
  );
}

function InlineEditor({ path, onDone }: { path: string; onDone: () => void }) {
  const c = useActiveCase();
  const setField = useSiatStore(s => s.setField);
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const value = String(getByPath(c, path) ?? '');
  React.useEffect(() => { ref.current?.focus(); }, []);
  return (
    <span className="block my-1">
      <textarea ref={ref} className="field-textarea font-[Arial] text-[12pt]" rows={Math.max(3, value.split('\n').length + 1)} value={value}
        onChange={e => setField(path, e.target.value)} onKeyDown={e => e.key === 'Escape' && onDone()} />
      <button type="button" className="btn-secondary text-xs mt-1" onClick={onDone}>Listo</button>
    </span>
  );
}
