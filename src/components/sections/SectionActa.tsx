import React from 'react';
import { CheckCircle, FileText, XCircle, Zap, AlertTriangle } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { parseActaIntervencion } from '../../parser/actaParser';
import { ParsedProposal, UTType } from '../../types';
import Field, { Card, Notice } from '../ui/Field';
import { ACTA_FICTICIA_2_VEHICULOS } from '../../../fixtures/actas';

const TIPO_LABEL: Record<UTType, string> = { vehiculo: 'Vehículo', motocicleta_menor: 'Moto / menor', peaton: 'Peatón', otro: 'Otro' };
const CONF_CLS = { alta: 'bg-green-100 text-green-800', media: 'bg-yellow-100 text-yellow-800', baja: 'bg-red-100 text-red-800' };

function groupOf(p: ParsedProposal): string {
  const t = p.target;
  if ('utIndex' in t) return `UT-${t.utIndex + 1}`;
  if (t.scope === 'lista') return 'Documentos y especies';
  return 'Datos generales';
}

export default function SectionActa() {
  const c = useActiveCase();
  const st = useSiatStore.getState();
  const [utCount, setUtCount] = React.useState<{ n: number; tipos: UTType[]; conf: string | null; snip: string } | null>(null);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [flags, setFlags] = React.useState<{ fallecido: boolean; menor: boolean } | null>(null);

  const analizar = () => {
    if (c.propuestas.some(p => p.status === 'pendiente') && !confirm('Hay propuestas sin revisar. ¿Volver a analizar el acta y reemplazar la lista de revisión? (Los datos ya aceptados se conservan.)')) return;
    const r = parseActaIntervencion(c.acta_transcripcion);
    st.setParseResult(r);
    setUtCount({ n: r.detectedUTCount, tipos: r.detectedUTTypes.length ? r.detectedUTTypes : Array(r.detectedUTCount).fill('vehiculo'), conf: r.utCountConfidence, snip: r.utCountSnippet });
    setFlags({ fallecido: r.hasDeceased, menor: r.hasMinors });
    setErrors({});
  };

  const cargarEjemplo = () => {
    if (c.acta_transcripcion.trim() && !confirm('¿Reemplazar el texto actual por el acta FICTICIA de ejemplo?')) return;
    st.setField('c.acta_transcripcion', ACTA_FICTICIA_2_VEHICULOS);
  };

  const accept = (id: string) => {
    const err = st.acceptProposal(id);
    setErrors(e => ({ ...e, [id]: err ?? '' }));
  };

  const textChanged = c.propuestas.length > 0 && c.propuestas_texto !== c.acta_transcripcion.replace(/\r\n?/g, '\n');
  const visibles = c.propuestas.filter(p => p.status !== 'descartado');
  const pendientes = visibles.filter(p => p.status === 'pendiente');
  const groups = [...new Set(visibles.map(groupOf))];
  const maxUT = Math.max(c.unidades.length, utCount?.n ?? 0, ...c.propuestas.map(p => ('utIndex' in p.target ? p.target.utIndex + 1 : 0)));

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <Card title={<span className="flex items-center gap-2"><FileText size={16} /> I. Transcripción del Acta de Intervención Policial</span>}
        actions={<button className="btn-ghost text-xs" onClick={cargarEjemplo}>Cargar acta ficticia de ejemplo</button>}>
        <Field path="c.acta_transcripcion" label="Texto completo del acta (pegue aquí)" kind="textarea" rows={14}
          placeholder="Pegue aquí el texto del Acta de Intervención Policial…" />
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" onClick={analizar} disabled={!c.acta_transcripcion.trim()}>
            <Zap size={14} /> Analizar acta y proponer datos
          </button>
          <span className="text-xs text-slate-500">El análisis se hace en este equipo. Ningún dato se aplica sin su confirmación.</span>
        </div>
      </Card>

      {textChanged && <Notice tone="warn">El texto del acta cambió después del último análisis. Vuelva a analizar para actualizar los fragmentos resaltados.</Notice>}

      {c.pistas_clase_accidente.length > 0 && (
        <Notice tone="warn">
          <strong>Pista no vinculante:</strong> el acta menciona <strong>{c.pistas_clase_accidente.join(', ')}</strong>.
          La clase de accidente <strong>no se asigna automáticamente</strong>: elíjala usted en II. Datos de la intervención, corroborándola con el manual de investigación.
        </Notice>
      )}
      {flags?.fallecido && <Notice tone="danger">Se detectan términos de <strong>fallecimiento</strong> en el acta. Si corresponde, marque «Fallecido» en la UT respectiva para activar necropsia y levantamiento de cadáver.</Notice>}
      {flags?.menor && <Notice tone="warn">Se detecta un posible <strong>menor de edad</strong>. Maneje su información con especial cuidado.</Notice>}

      {utCount && utCount.n > 0 && (
        <Card title="Unidades de tránsito detectadas">
          <p className="text-sm text-slate-700 mb-2">
            El acta menciona <strong>{utCount.n}</strong> unidad(es) <span className="text-xs text-slate-500">({utCount.snip}; confianza {utCount.conf})</span>. El caso tiene <strong>{c.unidades.length}</strong>.
          </p>
          {utCount.n > c.unidades.length ? (
            <>
              <div className="flex flex-wrap gap-2 mb-3">
                {utCount.tipos.map((t, i) => i >= c.unidades.length && (
                  <label key={i} className="text-xs flex items-center gap-1 border rounded px-2 py-1 bg-slate-50">
                    UT-{i + 1}:
                    <select className="border rounded px-1 py-0.5" value={t} onChange={e => setUtCount(u => u && ({ ...u, tipos: u.tipos.map((x, k) => (k === i ? e.target.value as UTType : x)) }))}>
                      {Object.entries(TIPO_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              <button className="btn-primary text-xs" onClick={() => st.ensureUnits(utCount.tipos)}>Crear {utCount.n - c.unidades.length} UT faltante(s)</button>
            </>
          ) : <p className="text-xs text-green-700">✓ El caso ya tiene las unidades necesarias. Revise sus tipos en III. Unidades de tránsito.</p>}
        </Card>
      )}

      {visibles.length > 0 && (
        <Card title={`Revisión de datos propuestos (${pendientes.length} por revisar)`}
          actions={<button className="btn-primary text-xs py-1.5" onClick={() => {
            const n = st.acceptAllHigh();
            if (n === 0) alert('No hay propuestas de confianza alta aplicables (¿faltan crear UT?).');
          }}><CheckCircle size={13} /> Aceptar todos los de confianza alta</button>}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ActaHighlighter text={c.propuestas_texto} proposals={visibles} activeId={activeId} onPick={id => {
              setActiveId(id);
              document.getElementById(`prop-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }} />
            <div className="space-y-4 lg:max-h-[70vh] lg:overflow-y-auto pr-1">
              {groups.map(g => (
                <div key={g}>
                  <h3 className="text-xs font-semibold uppercase text-slate-500 mb-1.5">{g}</h3>
                  <div className="space-y-2">
                    {visibles.filter(p => groupOf(p) === g).map(p => (
                      <ProposalCard key={p.id} p={p} maxUT={maxUT} active={activeId === p.id} error={errors[p.id]}
                        onHover={() => setActiveId(p.id)} onAccept={() => accept(p.id)} onDiscard={() => st.discardProposal(p.id)} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

function ActaHighlighter({ text, proposals, activeId, onPick }: { text: string; proposals: ParsedProposal[]; activeId: string | null; onPick: (id: string) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const chunks = React.useMemo(() => {
    const cuts = new Set([0, text.length]);
    proposals.forEach(p => { cuts.add(Math.max(0, p.start)); cuts.add(Math.min(text.length, p.end)); });
    const arr = [...cuts].sort((a, b) => a - b);
    return arr.slice(0, -1).map((s, i) => {
      const e = arr[i + 1];
      const covering = proposals.filter(p => p.start <= s && p.end >= e);
      return { s, e, ids: covering.map(p => p.id) };
    });
  }, [text, proposals]);

  React.useEffect(() => {
    ref.current?.querySelector('[data-active="1"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeId]);

  return (
    <div ref={ref} className="border border-slate-200 rounded-md p-3 bg-slate-50 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words lg:max-h-[70vh] overflow-y-auto">
      {chunks.map(ch => {
        const t = text.slice(ch.s, ch.e);
        if (!ch.ids.length) return <span key={ch.s}>{t}</span>;
        const isActive = activeId !== null && ch.ids.includes(activeId);
        return (
          <mark key={ch.s} data-active={isActive ? '1' : undefined} onClick={() => onPick(ch.ids[0])}
            className={`cursor-pointer rounded-sm ${isActive ? 'bg-amber-300 ring-1 ring-amber-500' : 'bg-blue-100 hover:bg-blue-200'}`}>{t}</mark>
        );
      })}
    </div>
  );
}

function ProposalCard({ p, maxUT, active, error, onHover, onAccept, onDiscard }: {
  p: ParsedProposal; maxUT: number; active: boolean; error?: string;
  onHover: () => void; onAccept: () => void; onDiscard: () => void;
}) {
  const update = useSiatStore(s => s.updateProposal);
  const done = p.status === 'aceptado';
  const isOcc = p.target.scope === 'ocupante';
  let occ: Record<string, string> = {};
  if (isOcc) { try { occ = JSON.parse(p.value); } catch { /* */ } }

  return (
    <div id={`prop-${p.id}`} onMouseEnter={onHover}
      className={`border rounded-md px-3 py-2 transition-colors ${done ? 'bg-green-50 border-green-200' : p.confidence === 'baja' ? 'bg-red-50 border-red-200' : 'bg-white border-slate-200'} ${active ? 'ring-2 ring-amber-400' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className="text-xs font-medium text-slate-700">{p.label}</span>
            <span className={`text-[11px] px-1.5 rounded font-medium ${CONF_CLS[p.confidence]}`}>confianza {p.confidence}</span>
            {done && <span className="text-[11px] text-green-700 font-medium">✓ aceptado</span>}
          </div>
          {isOcc ? (
            <dl className="text-xs grid grid-cols-[auto_1fr] gap-x-2">
              {Object.entries(occ).filter(([, v]) => v).map(([k, v]) => (<React.Fragment key={k}><dt className="text-slate-500">{k.replace('_', ' ')}</dt><dd>{v}</dd></React.Fragment>))}
            </dl>
          ) : p.target.scope === 'flag_fallecido' ? (
            <p className="text-sm">Marcar la unidad como <strong>fallecido</strong></p>
          ) : (
            <input className="field-input py-1 text-sm" value={p.value} disabled={done} onChange={e => update(p.id, { value: e.target.value })} />
          )}
          {p.candidates && !done && (
            <div className="mt-1.5 text-xs">
              <p className="text-amber-800 mb-0.5"><AlertTriangle size={11} className="inline" /> Hay varios candidatos; elija uno:</p>
              {p.candidates.map((cd, i) => (
                <label key={i} className="flex items-start gap-1.5 cursor-pointer">
                  <input type="radio" name={`cand-${p.id}`} checked={p.value === cd.value} onChange={() => update(p.id, { value: cd.value, start: cd.start, end: cd.end, snippet: cd.snippet })} />
                  <span>{cd.value}</span>
                </label>
              ))}
            </div>
          )}
          {'utIndex' in p.target && !done && (
            <label className="mt-1.5 text-xs text-slate-600 flex items-center gap-1">
              Asignar a:
              <select className="border rounded px-1 py-0.5" value={p.target.utIndex}
                onChange={e => update(p.id, { target: { ...p.target, utIndex: +e.target.value } as ParsedProposal['target'] })}>
                {Array.from({ length: Math.max(maxUT, 1) }, (_, i) => <option key={i} value={i}>UT-{i + 1}</option>)}
              </select>
            </label>
          )}
          <p className="mt-1 text-[11px] text-slate-500 truncate" title={p.snippet}>Fragmento: «{p.snippet}»</p>
          {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
        </div>
        {!done && (
          <div className="flex flex-col gap-1 shrink-0">
            <button onClick={onAccept} className="text-green-700 hover:text-green-900 p-0.5" title="Aceptar"><CheckCircle size={19} /></button>
            <button onClick={onDiscard} className="text-red-500 hover:text-red-700 p-0.5" title="Descartar"><XCircle size={19} /></button>
          </div>
        )}
      </div>
    </div>
  );
}
