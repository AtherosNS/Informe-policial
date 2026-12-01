import React from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { ocPath, utPath } from '../../store/paths';
import { UnidadTransito, UTType } from '../../types';
import { newOcupante } from '../../store/defaults';
import { calculateAge } from '../../utils/dateUtils';
import { displayName, formatFullName } from '../../utils/nameUtils';
import { formatDosageToWords } from '../../utils/dosageUtils';
import { validateCaseData } from '../../utils/validationUtils';
import Field, { Card, Fold, Grid, Notice } from '../ui/Field';
import ListEditor from '../ui/ListEditor';
import NoAplica from '../ui/NoAplica';
import PdfImportButton from '../ui/PdfImportButton';
import { readRecordPdf, readTivePdf } from '../../lib/pdfImport';

const TIPO: Record<UTType, { label: string; icon: string }> = {
  vehiculo: { label: 'Vehículo', icon: '🚗' },
  motocicleta_menor: { label: 'Moto / vehículo menor', icon: '🏍' },
  peaton: { label: 'Peatón', icon: '🚶' },
  otro: { label: 'Otro (animal, obstáculo, objeto)', icon: '⬚' },
};

export default function SectionUnidades() {
  const c = useActiveCase();
  const { addUT } = useSiatStore.getState();
  const focusPath = useSiatStore(s => s.focusPath);
  const [open, setOpen] = React.useState<Set<string>>(() => new Set(c.unidades.slice(0, 1).map(u => u.id)));
  const prevCount = React.useRef(c.unidades.length);

  React.useEffect(() => {
    if (c.unidades.length > prevCount.current) setOpen(o => new Set([...o, c.unidades[c.unidades.length - 1].id]));
    prevCount.current = c.unidades.length;
  }, [c.unidades]);
  React.useEffect(() => {
    const m = focusPath?.match(/^[uo]\.([^.]+)\./);
    if (m) setOpen(o => new Set([...o, m[1]]));
  }, [focusPath]);

  const toggle = (id: string) => setOpen(o => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <Card title="III. Unidades de tránsito participantes" actions={<>
        <button className="btn-secondary text-xs" onClick={() => addUT('vehiculo')}><Plus size={13} /> Vehículo</button>
        <button className="btn-secondary text-xs" onClick={() => addUT('motocicleta_menor')}><Plus size={13} /> Moto / menor</button>
        <button className="btn-secondary text-xs" onClick={() => addUT('peaton')}><Plus size={13} /> Peatón</button>
        <button className="btn-secondary text-xs" onClick={() => addUT('otro')}><Plus size={13} /> Otra</button>
      </>}>
        <p className="text-xs text-slate-500 mb-3">
          La numeración UT-1, UT-2… sigue el orden de esta lista y se actualiza en todo el informe al reordenar, duplicar o eliminar.
        </p>
        {c.unidades.length === 0 && <Notice tone="warn">No hay unidades. Agréguelas con los botones de arriba o desde el análisis del acta.</Notice>}
        <div className="space-y-3">
          {c.unidades.map((u, i) => <UTCard key={u.id} u={u} idx={i} total={c.unidades.length} open={open.has(u.id)} onToggle={() => toggle(u.id)} />)}
        </div>
      </Card>
    </div>
  );
}

function UTCard({ u, idx, total, open, onToggle }: { u: UnidadTransito; idx: number; total: number; open: boolean; onToggle: () => void }) {
  const c = useActiveCase();
  const { moveUT, duplicateUT, removeUT, update } = useSiatStore.getState();
  const issues = React.useMemo(() => validateCaseData(c).filter(i => i.path?.startsWith(`u.${u.id}.`)), [c, u.id]);
  const resumen = u.tipo === 'peaton' || u.tipo === 'otro'
    ? displayName(u.nombres, u.apellidos) || u.descripcion
    : [u.placa, u.carroceria, displayName(u.nombres, u.apellidos)].filter(Boolean).join(' · ');

  const changeTipo = (tipo: UTType) => update(cur => ({ ...cur, unidades: cur.unidades.map(x => (x.id === u.id ? { ...x, tipo } : x)) }));
  const setFallecido = (v: boolean) => update(cur => ({ ...cur, unidades: cur.unidades.map(x => (x.id === u.id ? { ...x, fallecido: v } : x)) }));

  return (
    <div className={`border rounded-lg ${open ? 'border-siat-200 shadow-sm' : 'border-slate-200'}`}>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-slate-50 rounded-t-lg">
        <button className="flex items-center gap-2 flex-1 min-w-0 text-left" onClick={onToggle}>
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          <span className="font-semibold text-siat-800 text-sm">UT-{u.numero}</span>
          <span className="text-sm">{TIPO[u.tipo].icon}</span>
          <span className="text-sm text-slate-600 truncate">{resumen || <em className="text-slate-400">sin datos</em>}</span>
          {u.fallecido && <span className="text-[11px] px-1.5 rounded bg-slate-800 text-white">fallecido</span>}
          {issues.some(i => i.level === 'warning') && <span className="text-[11px] px-1.5 rounded bg-red-100 text-red-700">{issues.filter(i => i.level === 'warning').length} aviso(s)</span>}
        </button>
        <div className="flex items-center gap-0.5">
          <button className="btn-ghost px-1.5" title="Subir" disabled={idx === 0} onClick={() => moveUT(idx, idx - 1)}><ArrowUp size={14} /></button>
          <button className="btn-ghost px-1.5" title="Bajar" disabled={idx === total - 1} onClick={() => moveUT(idx, idx + 1)}><ArrowDown size={14} /></button>
          <button className="btn-ghost px-1.5" title="Duplicar" onClick={() => duplicateUT(u.id)}><Copy size={14} /></button>
          <button className="btn-ghost px-1.5 text-red-600" title="Eliminar" onClick={() => confirm(`¿Eliminar la UT-${u.numero} y todos sus datos?`) && removeUT(u.id)}><Trash2 size={14} /></button>
        </div>
      </div>
      {open && (
        <div className="p-3">
          <div className="flex flex-wrap items-center gap-4 mb-3">
            <label className="text-sm flex items-center gap-2">Tipo:
              <select className="field-input py-1 w-auto" value={u.tipo} onChange={e => changeTipo(e.target.value as UTType)}>
                {Object.entries(TIPO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            {u.tipo !== 'otro' && (
              <label className="text-sm flex items-center gap-2">
                <input type="checkbox" checked={u.fallecido} onChange={e => setFallecido(e.target.checked)} />
                {u.tipo === 'peaton' ? 'Peatón fallecido' : 'Conductor fallecido'} <span className="text-xs text-slate-500">(activa necropsia / levantamiento)</span>
              </label>
            )}
          </div>
          {issues.map(i => <Notice key={i.id} tone={i.level === 'warning' ? 'warn' : 'info'}>{i.message}</Notice>)}
          {(u.tipo === 'vehiculo' || u.tipo === 'motocicleta_menor') && <VehiculoForm u={u} />}
          {u.tipo === 'otro' && <OtroForm u={u} />}
          {u.tipo !== 'otro' && <PersonaForm u={u} />}
          {u.tipo === 'peaton' && <PeatonForm u={u} />}
          {(u.tipo === 'vehiculo' || u.tipo === 'motocicleta_menor') && <DocumentosConductor u={u} />}
          {u.tipo === 'peaton' && <DocumentosPeaton u={u} />}
          {(u.tipo === 'vehiculo' || u.tipo === 'motocicleta_menor') && <Ocupantes u={u} />}
        </div>
      )}
    </div>
  );
}

function VehiculoForm({ u }: { u: UnidadTransito }) {
  const cat = useSiatStore(s => s.catalogos);
  const setField = useSiatStore(s => s.setField);
  const p = (k: string) => utPath(u.id, k);
  const menor = u.tipo === 'motocicleta_menor';
  return (
    <>
      <Fold title="Vehículo — características" open>
        <div className="mb-3"><PdfImportButton label="Extraer datos de tarjeta TIVe (PDF)" extract={readTivePdf} onApply={items => items.forEach(item => setField(p(item.path), item.value, 'pdf'))} /></div>
        <Grid cols={3}>
          <Field path={p('placa')} label="Placa de rodaje" placeholder={menor ? 'ej. 1234-5A (o SIN PLACA)' : 'ABC-123'} />
          <Field path={p('categoria')} label="Categoría" kind="combo" options={cat.categorias} />
          <Field path={p('carroceria')} label="Carrocería / clase" kind="combo" options={cat.carrocerias} />
          <Field path={p('marca')} label="Marca" />
          <Field path={p('modelo')} label="Modelo" />
          <Field path={p('color')} label="Color" />
          <Field path={p('motor')} label="N.º de motor" optional={menor} />
          <Field path={p('vin')} label="VIN" optional={menor} />
        </Grid>
        <div className="flex items-center gap-2 mb-1"><p className="text-xs font-semibold text-slate-600">Medidas (tarjeta de propiedad)</p><NoAplica k="medidas" utId={u.id} /></div>
        <Grid cols={3}>
          <Field path={p('longitud')} label="Longitud (m)" />
          <Field path={p('altura')} label="Altura (m)" />
          <Field path={p('ancho')} label="Ancho (m)" />
        </Grid>
      </Fold>
      <Fold title="Circulación, situación y consecuencia" open>
        <Field path={p('via_circulacion')} label="Vía por la que circulaba" />
        <Grid>
          <Field path={p('sentido_circulacion_acta')} label="Sentido según acta (preliminar)" />
          <Field path={p('sentido_circulacion_definitivo')} label="Sentido de circulación definitivo (va al informe)"
            after={u.sentido_circulacion_acta && !u.sentido_circulacion_definitivo && (
              <button className="btn-ghost text-[11px] py-0 px-1.5" onClick={() => setField(p('sentido_circulacion_definitivo'), u.sentido_circulacion_acta)}>Usar el del acta</button>
            )} />
        </Grid>
        <div className="flex items-center gap-2 mb-1"><p className="text-xs font-semibold text-slate-600">Origen y destino del recorrido</p><NoAplica k="origen_destino" utId={u.id} /></div>
        <Grid>
          <Field path={p('origen')} label="Lugar de origen" />
          <Field path={p('destino')} label="Lugar de destino" />
        </Grid>
        <Grid>
          <Field path={p('situacion')} label="Situación del conductor" kind="combo" options={cat.situaciones} />
          <Field path={p('consecuencia_ut')} label="Consecuencia (de esta UT)" kind="combo" options={cat.consecuencias} />
        </Grid>
      </Fold>
      <Fold title="Documentos del vehículo (SUNARP, SOAT, CITV)">
        <Grid>
          <Field path={p('partida_registral')} label="Partida registral (TIVe SUNARP)" />
          <Field path={p('propietario')} label="Propietario (SUNARP)" />
        </Grid>
        <Field path={p('tive_datos_adicionales')} label="Otros datos técnicos extraídos de la TIVe" kind="textarea" rows={2} optional />
        <div className="flex items-center gap-2 mb-1"><p className="text-xs font-semibold text-slate-600">SOAT</p><NoAplica k="soat" utId={u.id} /></div>
        <Grid cols={4}>
          <Field path={p('soat_estado')} label="Estado" kind="combo" options={['vigente', 'no vigente', 'no registra SOAT']} />
          <Field path={p('soat_vigencia')} label="Vigencia hasta" kind="date" />
          <Field path={p('soat_nro')} label="N.º certificado" />
          <Field path={p('soat_compania')} label="Compañía" />
        </Grid>
        <div className="flex items-center gap-2 mb-1"><p className="text-xs font-semibold text-slate-600">Certificado de Inspección Técnica Vehicular</p><NoAplica k="citv" utId={u.id} /></div>
        <Grid cols={3}>
          <Field path={p('citv_estado')} label="Estado" kind="combo" options={['vigente', 'no vigente', 'no registra CITV']} />
          <Field path={p('citv_vigencia')} label="Vigencia hasta" kind="date" />
          <Field path={p('citv_nro')} label="N.º certificado" />
        </Grid>
      </Fold>
      <Fold title={<span className="flex items-center gap-2">Examen del vehículo (peritaje) <NoAplica k="examen" utId={u.id} /></span>}>
        <Grid cols={3}>
          <Field path={p('perito')} label="Técnico perito" />
          <Field path={p('fecha_peritaje')} label="Fecha" kind="date" />
          <Field path={p('lugar_peritaje')} label="Lugar" />
        </Grid>
        <Grid>
          <Field path={p('sist_electrico')} label="Sistema eléctrico" />
          <Field path={p('sist_frenos')} label="Sistema de frenos" />
          <Field path={p('sist_direccion')} label="Sistema de dirección" />
          <Field path={p('sist_transmision')} label="Sistema de transmisión" />
          <Field path={p('sist_suspension')} label="Sistema de suspensión" />
          <Field path={p('planta_motriz')} label="Planta motriz" />
        </Grid>
        <Field path={p('sist_otros')} label="Otros" optional />
      </Fold>
      <Fold title="Daños">
        <Field path={p('danos_preliminares_acta')} label="Daños preliminares según acta (referencia; no se exporta)" kind="textarea" rows={2} optional />
        <ListEditor path={p('danos')} label="Daños constatados en el vehículo (van al informe)" placeholder="ej. Parachoque delantero deformado" />
        {u.danos_preliminares_acta && u.danos.length === 0 && (
          <button className="btn-ghost text-xs" onClick={() => setField(p('danos'), u.danos_preliminares_acta.split(/,\s*(?![^()]*\))/).map(s => s.trim().replace(/\.$/, '')).filter(Boolean))}>
            Copiar los daños del acta a la lista (para revisar)
          </button>
        )}
      </Fold>
    </>
  );
}

function PersonaForm({ u }: { u: UnidadTransito }) {
  const c = useActiveCase();
  const cat = useSiatStore(s => s.catalogos);
  const setField = useSiatStore(s => s.setField);
  const update = useSiatStore(s => s.update);
  const p = (k: string) => utPath(u.id, k);
  const calc = u.fecha_nacimiento ? calculateAge(u.fecha_nacimiento, c.fecha_accidente || undefined) : null;
  const words = `${u.nombres} ${u.apellidos}`.trim().split(/\s+/).filter(Boolean);
  const resplit = (n: number) => {
    const r = formatFullName(words.join(' '), n);
    update(cur => {
      const unidades = cur.unidades.map(x => (x.id === u.id ? { ...x, nombres: r.nombres, apellidos: r.apellidos } : x));
      return { ...cur, unidades };
    });
  };
  const titulo = u.tipo === 'peaton' ? 'Peatón — Generales de Ley' : 'Conductor — Generales de Ley';
  return (
    <Fold title={titulo} open>
      <Grid>
        <Field path={p('nombres')} label="Nombres" placeholder="Nombres propios (ej. Carlos Andrés)" />
        <Field path={p('apellidos')} label="Apellidos" placeholder="APELLIDOS"
          hint={words.length > 2 && (
            <span className="flex flex-wrap items-center gap-1">Apellidos = últimas
              {[1, 2, 3, 4].filter(n => n < words.length).map(n => (
                <button key={n} type="button" className={`px-1.5 rounded border text-[11px] ${u.apellidos.split(/\s+/).filter(Boolean).length === n ? 'bg-siat-700 text-white' : 'bg-white'}`} onClick={() => resplit(n)}>{n}</button>
              ))} palabra(s) · en el informe: <strong>{displayName(u.nombres, u.apellidos)}</strong>
            </span>
          )} />
      </Grid>
      <Grid cols={3}>
        <Field path={p('fecha_nacimiento')} label="Fecha de nacimiento" kind="date" />
        <Field path={p('edad')} label="Edad"
          hint={calc !== null && (String(calc) === u.edad
            ? <span className="text-green-700">Coincide con la fecha de nacimiento.</span>
            : <span className="text-amber-700">Calculada: {calc} años{u.edad && ` (difiere de ${u.edad})`}. <button type="button" className="underline" onClick={() => setField(p('edad'), String(calc), 'calculado')}>Usar calculada</button></span>)} />
        <Field path={p('dni')} label="DNI" placeholder="8 dígitos o SIN DOCUMENTOS"
          hint={c.acta_values[p('dni')] && c.acta_values[p('dni')] !== u.dni && u.dni ? <span className="text-red-700">Difiere del acta ({c.acta_values[p('dni')]}).</span> : undefined} />
        <Field path={p('natural_de')} label="Natural de" />
        <Field path={p('estado_civil')} label="Estado civil" kind="combo" options={cat.estados_civiles} />
        <Field path={p('ocupacion')} label="Ocupación" />
        <Field path={p('grado_instruccion')} label="Grado de instrucción" kind="combo" options={cat.grados_instruccion} />
        <Field path={p('celular')} label="Celular" optional />
      </Grid>
      <Field path={p('domicilio')} label="Domicilio" />
      {(u.lesiones_centro || u.lesiones_medico || u.lesiones_diagnostico || u.lesiones_cmp) ? (
        <>
          <p className="text-xs font-semibold text-slate-600 mb-1">Atención médica según acta</p>
          <Grid cols={4}>
            <Field path={p('lesiones_centro')} label="Centro médico" optional />
            <Field path={p('lesiones_medico')} label="Médico" optional />
            <Field path={p('lesiones_cmp')} label="CMP" optional />
            <Field path={p('lesiones_diagnostico')} label="Diagnóstico" optional />
          </Grid>
        </>
      ) : null}
    </Fold>
  );
}

function PeatonForm({ u }: { u: UnidadTransito }) {
  const p = (k: string) => utPath(u.id, k);
  return (
    <Fold title="Peatón — desplazamiento y actividad" open>
      <Field path={p('peaton_sentido')} label="Sentido de desplazamiento" kind="textarea" rows={2} after={<NoAplica k="peaton_sentido" utId={u.id} />} />
      <Field path={p('peaton_actividad')} label="Actividad en el lugar" kind="textarea" rows={2} after={<NoAplica k="peaton_actividad" utId={u.id} />} />
      <Field path={p('peaton_observaciones')} label="Observaciones" kind="textarea" rows={2} optional after={<NoAplica k="peaton_observaciones" utId={u.id} />} />
      <Grid>
        <Field path={p('situacion')} label="Situación" kind="combo" options={useSiatStore.getState().catalogos.situaciones} />
        <Field path={p('consecuencia_ut')} label="Consecuencia" kind="combo" options={useSiatStore.getState().catalogos.consecuencias} />
      </Grid>
    </Fold>
  );
}

function OtroForm({ u }: { u: UnidadTransito }) {
  const p = (k: string) => utPath(u.id, k);
  return (
    <Fold title="Descripción del participante" open>
      <Field path={p('descripcion')} label="Descripción (ej. animal vacuno, poste de alumbrado)" />
      <Field path={p('observaciones_otro')} label="Observaciones" kind="textarea" rows={2} optional after={<NoAplica k="observaciones_otro" utId={u.id} />} />
      <Grid>
        <Field path={p('situacion')} label="Situación" optional />
        <Field path={p('consecuencia_ut')} label="Consecuencia" />
      </Grid>
    </Fold>
  );
}

function DosajeFields({ u }: { u: UnidadTransito }) {
  const setField = useSiatStore(s => s.setField);
  const p = (k: string) => utPath(u.id, k);
  const formatted = formatDosageToWords(u.dosaje_resultado);
  return (
    <>
      <div className="flex items-center gap-2 mb-1"><p className="text-xs font-semibold text-slate-600">Dosaje etílico</p><NoAplica k="dosaje" utId={u.id} /></div>
      <Grid cols={4}>
        <Field path={p('dosaje_nro')} label="N.º certificado" />
        <Field path={p('dosaje_fecha')} label="Fecha" kind="date" />
        <Field path={p('dosaje_unidad')} label="Practicado por" />
        <Field path={p('dosaje_resultado')} label="Resultado" placeholder="ej. 0.00 g/l"
          hint={u.dosaje_resultado && formatted !== u.dosaje_resultado && (
            <button type="button" className="underline text-siat-700" onClick={() => setField(p('dosaje_resultado'), formatted)}>Formatear: {formatted}</button>
          )} />
      </Grid>
      <Field path={p('toxicologico')} label="Examen toxicológico" kind="textarea" rows={2} after={<NoAplica k="toxicologico" utId={u.id} />} />
    </>
  );
}

function DocumentosConductor({ u }: { u: UnidadTransito }) {
  const p = (k: string) => utPath(u.id, k);
  const setField = useSiatStore(s => s.setField);
  return (
    <Fold title="Conductor — documentos instrumentales">
      <div className="flex flex-wrap gap-2 mb-3">
        <PdfImportButton label="Extraer récord (PDF)" extract={readRecordPdf} onApply={items => items.forEach(item => setField(p(item.path), item.value, 'pdf'))} />
      </div>
      <Field path={p('licencia')} label="Licencia de conducir (resultado / extracción del reporte MTC)" kind="textarea" rows={3} placeholder="Puede ingresar el texto extraído del PDF o completar manualmente. Ej.: D80156367, clase A, categoría IIA, expedido 17/05/2013, vigente hasta 16/01/2031, sin restricciones, emitida por GRTYC LA LIBERTAD - CEM." after={<NoAplica k="licencia" utId={u.id} />} />
      <DosajeFields u={u} />
      <div className="flex items-center gap-2 mb-1"><p className="text-xs font-semibold text-slate-600">Certificado médico legal</p><NoAplica k="cml" utId={u.id} /></div>
      <Grid cols={3}>
        <Field path={p('cml_nro')} label="N.º" />
        <Field path={p('cml_fecha')} label="Fecha" kind="date" />
      </Grid>
      <Field path={p('cml_conclusiones')} label="Conclusiones" kind="textarea" rows={2} />
      <Field path={p('record_conductor')} label="Récord del conductor (texto del reporte MTC)" kind="textarea" rows={3} placeholder="Ingrese el texto del PDF o transcriba el resultado del reporte." after={<NoAplica k="record" utId={u.id} />} />
      {u.fallecido && <Field path={p('protocolo_necropsia')} label="Protocolo de necropsia" kind="textarea" rows={3} after={<NoAplica k="necropsia" utId={u.id} />} />}
      <Field path={p('revision_tecnica')} label="Revisión técnica" kind="textarea" rows={2} after={<NoAplica k="revision_tecnica" utId={u.id} />} />
      <Field path={p('peritaje_danos')} label="Peritaje de daños" kind="textarea" rows={2} after={<NoAplica k="peritaje_danos" utId={u.id} />} />
      <Field path={p('antecedentes_requisitoria')} label="Antecedentes y requisitoria" kind="textarea" rows={2} after={<NoAplica k="antecedentes" utId={u.id} />} />
      <Field path={p('ecuanimidad')} label="Estado del conductor (ecuanimidad), para el análisis integral" placeholder="ej. ecuanimidad" />
    </Fold>
  );
}

function DocumentosPeaton({ u }: { u: UnidadTransito }) {
  const p = (k: string) => utPath(u.id, k);
  return (
    <Fold title="Peatón — diligencias y documentos">
      <DosajeFields u={u} />
      {!u.fallecido && (
        <>
          <div className="flex items-center gap-2 mb-1"><p className="text-xs font-semibold text-slate-600">Reconocimiento médico legal</p><NoAplica k="cml" utId={u.id} /></div>
          <Grid cols={3}>
            <Field path={p('cml_nro')} label="N.º" />
            <Field path={p('cml_fecha')} label="Fecha" kind="date" />
          </Grid>
          <Field path={p('cml_conclusiones')} label="Conclusiones" kind="textarea" rows={2} />
        </>
      )}
      {u.fallecido && (
        <>
          <Field path={p('peaton_declaracion_familiar')} label="Declaración del familiar" kind="textarea" rows={3} after={<NoAplica k="declaracion_familiar" utId={u.id} />} />
          <Field path={p('peaton_examen_cadaver')} label="Examen de cadáver" kind="textarea" rows={3} after={<NoAplica k="examen_cadaver" utId={u.id} />} />
          <Field path={p('protocolo_necropsia')} label="Protocolo de necropsia" kind="textarea" rows={3} after={<NoAplica k="necropsia" utId={u.id} />} />
          <div className="flex items-center gap-2 mb-1"><p className="text-xs font-semibold text-slate-600">Acta de levantamiento de cadáver</p><NoAplica k="levantamiento" utId={u.id} /></div>
          <Field path={p('peaton_levantamiento_prendas')} label="Estudio de prendas" kind="textarea" rows={2} />
          <Field path={p('peaton_levantamiento_lesiones')} label="Estudio de lesiones" kind="textarea" rows={2} />
          <Field path={p('peaton_certificado_necropsia')} label="Certificado de necropsia" kind="textarea" rows={2} after={<NoAplica k="certificado_necropsia" utId={u.id} />} />
        </>
      )}
    </Fold>
  );
}

function Ocupantes({ u }: { u: UnidadTransito }) {
  const update = useSiatStore(s => s.update);
  const setOcs = (fn: (o: UnidadTransito['ocupantes']) => UnidadTransito['ocupantes']) =>
    update(cur => ({ ...cur, unidades: cur.unidades.map(x => (x.id === u.id ? { ...x, ocupantes: fn(x.ocupantes) } : x)) }));
  return (
    <Fold title={`Ocupantes / pasajeros (${u.ocupantes.length})`} open={u.ocupantes.length > 0}>
      {u.ocupantes.map((o, i) => (
        <div key={o.id} className="border border-slate-200 rounded-md p-2 mb-2">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-semibold text-slate-600">Ocupante {i + 1}</span>
            <button className="btn-ghost px-1.5 text-red-600" onClick={() => setOcs(l => l.filter(x => x.id !== o.id))} title="Quitar"><X size={13} /></button>
          </div>
          <Grid cols={3}>
            <Field path={ocPath(u.id, o.id, 'nombres')} label="Nombre" optional />
            <Field path={ocPath(u.id, o.id, 'edad')} label="Edad" optional />
            <Field path={ocPath(u.id, o.id, 'dni')} label="DNI (o SIN DOCUMENTOS)" optional />
            <Field path={ocPath(u.id, o.id, 'centro_medico')} label="Centro médico" optional />
            <Field path={ocPath(u.id, o.id, 'traslado_por')} label="Trasladado por" optional />
            <Field path={ocPath(u.id, o.id, 'medico')} label="Médico" optional />
            <Field path={ocPath(u.id, o.id, 'cmp')} label="CMP" optional />
            <Field path={ocPath(u.id, o.id, 'natural_de')} label="Natural de" optional />
            <Field path={ocPath(u.id, o.id, 'estado_civil')} label="Estado civil" optional />
            <Field path={ocPath(u.id, o.id, 'ocupacion')} label="Ocupación" optional />
            <Field path={ocPath(u.id, o.id, 'domicilio')} label="Domicilio" optional />
            <Field path={ocPath(u.id, o.id, 'grado_instruccion')} label="Grado de instrucción" optional />
          </Grid>
          <Field path={ocPath(u.id, o.id, 'diagnostico')} label="Diagnóstico" optional />
          <Grid cols={3}>
            <Field path={ocPath(u.id, o.id, 'cml_nro')} label="Certificado médico legal N.º" optional />
            <Field path={ocPath(u.id, o.id, 'cml_fecha')} label="Fecha del certificado" kind="date" optional />
          </Grid>
          <Field path={ocPath(u.id, o.id, 'cml_conclusiones')} label="Conclusiones médico legales" kind="textarea" rows={2} optional />
          <Grid cols={3}>
            <Field path={ocPath(u.id, o.id, 'declaracion_fecha')} label="Fecha de declaración" kind="date" optional />
            <Field path={ocPath(u.id, o.id, 'declaracion_hora')} label="Hora" kind="time" optional />
            <Field path={ocPath(u.id, o.id, 'declaracion_recepcionada_por')} label="Recepcionada por" optional />
          </Grid>
          <Field path={ocPath(u.id, o.id, 'declaracion_texto')} label="Declaración del ocupante" kind="textarea" rows={3} optional />
        </div>
      ))}
      <button className="btn-secondary text-xs mb-2" onClick={() => setOcs(l => [...l, newOcupante()])}><UserPlus size={13} /> Agregar ocupante</button>
    </Fold>
  );
}
