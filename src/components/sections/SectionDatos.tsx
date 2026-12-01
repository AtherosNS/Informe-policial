import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import Field, { Card, Grid, Notice } from '../ui/Field';
import ListEditor from '../ui/ListEditor';

export default function SectionDatos() {
  const c = useActiveCase();
  const cat = useSiatStore(s => s.catalogos);
  const goTo = useSiatStore(s => s.goTo);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Card title="Encabezado del informe">
        <Grid cols={3}>
          <Field path="c.n_informe" label="N.º de informe" placeholder="ej. 125" />
          <Field path="c.anio" label="Año" />
          <Field path="c.fecha_informe" label="Fecha del informe" kind="date" />
        </Grid>
        <Field path="c.instructor" label="Instructor (grado y nombre, va bajo la firma)" placeholder="ej. S2 PNP …" />
      </Card>

      <Card title="Competencia">
        <Grid>
          <Field path="c.fiscal" label="Fiscal" placeholder="ej. Dr(a). …" />
          <Field path="c.cargo_fiscal" label="Cargo / fiscalía" placeholder="ej. Fiscal Provincial de la … Fiscalía Provincial Penal …" />
        </Grid>
        <Field path="c.oficio_fiscal" label="Oficio / disposición fiscal (va en Antecedentes)" kind="textarea" rows={2} />
      </Card>

      <Card title="A. Situación">
        <Notice tone="warn">
          La <strong>clase de accidente</strong> se elige manualmente: la app no la deduce. Corrobórela con el manual de investigación.
          Puede ampliar la lista en <button className="underline" onClick={() => goTo('catalogos')}>Catálogos</button>.
        </Notice>
        <Field path="c.clase_accidente" label="Clase de accidente (manual)" kind="combo" options={cat.clases_accidente}
          placeholder="Seleccione o escriba…"
          hint={c.pistas_clase_accidente.length > 0 && <>Pista no vinculante del acta: {c.pistas_clase_accidente.join(', ')}.</>} />
        <Field path="c.consecuencia" label="Consecuencia" kind="combo" options={cat.consecuencias} />
        <Field path="c.lugar" label="Lugar del hecho" kind="textarea" rows={2} placeholder="ej. la intersección de la Av. … con la Av. …, distrito de …" />
        <Field path="c.jurisdiccion" label="Jurisdicción policial" placeholder="ej. Comisaría PNP Bellavista" />
        <Grid>
          <Field path="c.clase_via" label="Clase de vía" kind="combo" options={cat.clases_via} />
          <Field path="c.zona" label="Zona" kind="combo" options={cat.zonas} />
        </Grid>
      </Card>

      <Card title="Fechas y horas">
        <Notice tone="info">El acta suele registrar la hora de <strong>intervención</strong>, no la del accidente. Son campos separados: la app no copia uno en otro.</Notice>
        <Grid>
          <Field path="c.fecha_accidente" label="Fecha del accidente" kind="date" />
          <Field path="c.hora_accidente" label="Hora del accidente" kind="time" />
          <Field path="c.fecha_comunicacion" label="Fecha de comunicación" kind="date" />
          <Field path="c.hora_comunicacion" label="Hora de comunicación" kind="time" />
          <Field path="c.fecha_intervencion" label="Fecha de intervención" kind="date" />
          <Field path="c.hora_intervencion" label="Hora de intervención" kind="time" />
        </Grid>
        {(c.fecha_termino_acta || c.hora_termino_acta) && (
          <p className="text-xs text-slate-500">Referencia (no se exporta): el acta concluyó el {c.fecha_termino_acta || '—'} a las {c.hora_termino_acta || '—'} horas.</p>
        )}
      </Card>

      <Card title="B. Antecedentes">
        <p className="text-xs text-slate-500 mb-2">Se incluyen siempre «Acta de intervención policial de fecha …» y el oficio fiscal (si lo registró).</p>
        <ListEditor path="c.antecedentes_extra" placeholder="Antecedente adicional…" />
      </Card>

      <Card title="C. Diligencias efectuadas">
        <Field path="c.textos_fijos.diligencia_itp" label="Texto fijo (editable)" kind="textarea" rows={2} />
        <ListEditor path="c.diligencias_extra" label="Otras diligencias" placeholder="ej. Se recepcionó la declaración del conductor…" multiline />
      </Card>

      <Card title="D. Documentos recibidos">
        <ListEditor path="c.documentos_recibidos" placeholder="ej. Licencia de conducir N° …" multiline />
      </Card>
    </div>
  );
}
