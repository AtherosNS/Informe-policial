import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { utPath, viaPath } from '../../store/paths';
import { newVia } from '../../store/defaults';
import { pickImage } from '../../lib/caseIO';
import { displayName } from '../../utils/nameUtils';
import Field, { Card, Fold, Grid, Notice } from '../ui/Field';
import ListEditor from '../ui/ListEditor';
import NoAplica from '../ui/NoAplica';

const VIA = [
  ['via_configuracion', 'Configuración'], ['via_material', 'Material y estado de la calzada'],
  ['via_dispositivos', 'Dispositivos de control de tránsito'], ['via_ordenamiento', 'Ordenamiento del tránsito'],
  ['via_maniobrabilidad', 'Área de maniobrabilidad'], ['via_iluminacion', 'Iluminación'],
  ['via_visibilidad', 'Visibilidad'], ['via_intensidad', 'Intensidad vehicular'], ['via_fluidez', 'Fluidez vehicular'],
] as const;

const ANALISIS = [
  ['analisis_danos', 'C. Análisis comparativo de daños'], ['analisis_lesiones', 'D. Análisis de lesiones'],
  ['analisis_danos_lesiones', 'E. Análisis de daños y lesiones'], ['analisis_evidencias', 'F. Análisis de evidencias'],
  ['analisis_via', 'G. Análisis de la vía'],
] as const;

export default function SectionAnalitica() {
  const c = useActiveCase();
  const update = useSiatStore(s => s.update);
  const setField = useSiatStore(s => s.setField);
  const vehiculos = c.unidades.filter(u => u.tipo === 'vehiculo' || u.tipo === 'motocicleta_menor');

  const subirCroquis = async () => {
    try { setField('c.croquis_imagen', await pickImage()); } catch (e) { if ((e as Error).message !== 'Sin archivo') alert((e as Error).message); }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Notice tone="info">
        Los textos de análisis, factores y conclusiones los redacta el investigador. «Insertar dato» solo copia datos ya capturados (placas, nombres, dosaje, medidas…).
      </Notice>

      <Card title="A. Inspección Técnico Policial (ITP)">
        <Grid>
          <Field path="c.instructor_itp" label="Instructor de la ITP" />
          <Field path="c.delegacion_itp" label="Delegación" />
        </Grid>
        <Field path="c.participantes_itp" label="Con participación de" placeholder="Nombres y apellidos de participantes; indique si estuvieron con abogado defensor y CALL" />
        <Field path="c.llegada_escena" label="Llegada al lugar del evento" kind="textarea" rows={2} insertable />
        <Fold title="Textos fijos de la plantilla (editables)">
          <Field path="c.textos_fijos.metodo_ingreso" label="Método utilizado de ingreso a la escena" kind="textarea" rows={2} />
          <Field path="c.textos_fijos.perennizacion" label="Perennización" kind="textarea" rows={2} />
          <ListEditor path="c.textos_fijos.zona_conflicto_considerar" label="Zona de conflicto — «Teniendo en consideración:»" />
          <ListEditor path="c.textos_fijos.integral_considerar" label="Análisis integral — «Teniendo en consideración:»" />
          <p className="text-xs text-slate-500">{'{{UNIDADES}}'} se reemplaza por «la UT-1 y la UT-2…»; {'{{VIA_CONFIGURACION}}'} por la configuración de la vía.</p>
        </Fold>
        <Fold title="Referente a la vía" open>
          {VIA.map(([k, l]) => <Field key={k} path={`c.${k}`} label={l} after={<NoAplica k={k} />} />)}
        </Fold>
        <Fold title={`Medidas de la vía (${c.vias_medidas.length})`} open>
          {c.vias_medidas.map((v, i) => (
            <div key={v.id} className="border border-slate-200 rounded-md p-2 mb-2">
              <div className="flex items-end gap-2">
                <div className="flex-1"><Field path={viaPath(v.id, 'nombre_via')} label={`Vía ${i + 1}`} placeholder="ej. Av. Los Álamos" /></div>
                <button className="btn-ghost text-red-600 px-1.5 mb-3" title="Quitar vía" onClick={() => update(cur => ({ ...cur, vias_medidas: cur.vias_medidas.filter(x => x.id !== v.id) }))}><X size={14} /></button>
              </div>
              <ListEditor path={viaPath(v.id, 'medidas')} placeholder="ej. Calzada, lado norte: ___ m" addLabel="Agregar medida" />
              <div className="flex flex-wrap gap-1.5 mt-1">{['Calzada','Acera','Zona jardín','Zona tierra','Zona estacionamiento','Separador central'].map(tipo => <button key={tipo} className="btn-ghost text-xs" onClick={() => update(cur => ({...cur, vias_medidas: cur.vias_medidas.map(x => x.id === v.id ? {...x, medidas:[...x.medidas, `${tipo}, lado norte: ___ m`]} : x)}))}>+ {tipo}</button>)}</div>
            </div>
          ))}
          <button className="btn-secondary text-xs mb-2" onClick={() => update(cur => ({ ...cur, vias_medidas: [...cur.vias_medidas, newVia()] }))}><Plus size={13} /> Agregar vía</button>
        </Fold>
        <Field path="c.clima" label="Condiciones climatéricas" />
        <Field path="c.punto_referencia" label="Punto de referencia (P.R.)" />
        <div className="mb-3">
          <p className="field-label">Imagen del punto de referencia o croquis (opcional)</p>
          {c.croquis_imagen ? (
            <div className="flex items-start gap-3">
              <img src={`data:image/${c.croquis_imagen.tipo === 'jpg' ? 'jpeg' : 'png'};base64,${c.croquis_imagen.base64}`} alt="Croquis" className="max-h-40 border rounded" />
              <div className="text-xs text-slate-600 space-y-1">
                <p>{c.croquis_imagen.nombre} · {c.croquis_imagen.width}×{c.croquis_imagen.height}px</p>
                <button className="btn-secondary text-xs" onClick={subirCroquis}>Reemplazar</button>
                <button className="btn-ghost text-xs text-red-600" onClick={() => setField('c.croquis_imagen', null)}><Trash2 size={12} /> Quitar</button>
              </div>
            </div>
          ) : <button className="btn-secondary text-xs" onClick={subirCroquis}><ImagePlus size={13} /> Cargar imagen (PNG/JPG)</button>}
        </div>
        <Fold title="Referente a las evidencias" open>
          {([['evid_biologica','Evidencia biológica'],['evid_material','Evidencia material'],['evid_fisica','Evidencia física']] as const).map(([key,label]) => <div key={key}><Field path={`c.${key}`} label={label} after={<NoAplica k={key} />} /><button className="btn-ghost text-xs" onClick={() => setField(`c.${key}`, 'No se hallaron.')}>No se hallaron</button></div>)}
        </Fold>
        <Fold title="Zona de conflicto" open>
          <Field path="c.zona_impacto" label="Área de impacto de las unidades participantes" kind="textarea" rows={2} insertable after={<NoAplica k="zona_impacto" />} />
          <Field path="c.zona_despiste" label="Punto de despiste" after={<NoAplica k="zona_despiste" />} />
          <Field path="c.zona_volcadura" label="Área de volcadura" after={<NoAplica k="zona_volcadura" />} />
          <Field path="c.zona_caida" label="Área de caída" after={<NoAplica k="zona_caida" />} />
        </Fold>
        <Fold title="Posiciones finales" open>
          {c.unidades.map(u => <div key={u.id}><label className="field-label">UT-{u.numero} — tipo de participante</label><select className="field-input mb-2" onChange={e => setField(utPath(u.id,'posicion_final'), e.target.value ? `${e.target.value}: ` : '')} defaultValue=""><option value="">Escribir tipo o elegir…</option>{['Conductor','Ocupante','Peatón','Otro participante'].map(x=><option key={x}>{x}</option>)}</select><Field path={utPath(u.id, 'posicion_final')} label="Posición final" kind="textarea" rows={2} insertable /></div>)}
          <Field path="c.observaciones_itp" label="Observaciones" kind="textarea" rows={3} optional />
        </Fold>
      </Card>

      <Card title="B. Cálculo y determinación de velocidad" actions={<NoAplica k="velocidad" />}>
        {vehiculos.length === 0 && <p className="text-sm text-slate-500">Sin vehículos.</p>}
        {vehiculos.map(u => <Field key={u.id} path={utPath(u.id, 'velocidad')} label={`UT-${u.numero} (${u.placa || 'sin placa'})`} kind="textarea" rows={3} insertable />)}
      </Card>

      <Card title="C – G. Análisis">
        {ANALISIS.map(([k, l]) => <Field key={k} path={`c.${k}`} label={l} kind="textarea" rows={5} insertable after={<NoAplica k={k} />} />)}
      </Card>

      <Card title="H. Análisis de versión" actions={<NoAplica k="analisis_version" />}>
        <p className="text-xs text-slate-500 mb-2">Cada versión se arma con la declaración registrada en IV. Aquí redacta la conclusión.</p>
        <Field path="c.conclusion_versiones" label="«Se concluye que…»" kind="textarea" rows={4} insertable />
      </Card>

      <Card title="I – J. Derecho de paso y otros análisis">
        <Field path="c.analisis_derecho_paso" label="I. Análisis de derecho de paso" kind="textarea" rows={4} insertable after={<NoAplica k="analisis_derecho_paso" />} />
        <Field path="c.otros_analisis" label="J. Otros análisis necesarios" kind="textarea" rows={3} insertable after={<NoAplica k="otros_analisis" />} />
      </Card>

      <Card title="K. Análisis integral">
        <p className="text-xs text-slate-500 mb-2">Las frases «Que la UT…» se arman con los datos de cada unidad; añada a cada una su análisis específico.</p>
        {c.unidades.map(u => (
          <Field key={u.id} path={utPath(u.id, 'analisis_especifico')} kind="textarea" rows={3} insertable
            label={`UT-${u.numero}${u.tipo === 'peaton' ? ' (peatón)' : ''} ${displayName(u.nombres, u.apellidos)}: análisis específico`} />
        ))}
        <Field path="c.dinamica_impacto" label="Motivo por el cual se produce el impacto" kind="textarea" rows={4} insertable />
      </Card>
    </div>
  );
}
