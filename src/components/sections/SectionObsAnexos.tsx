import React from 'react';
import { useActiveCase } from '../../store/useSiatStore';
import { validateCaseData } from '../../utils/validationUtils';
import Field, { Card, Notice } from '../ui/Field';
import ListEditor from '../ui/ListEditor';

export default function SectionObsAnexos() {
  const c = useActiveCase();
  const recordatorios = React.useMemo(() => validateCaseData(c).filter(i => i.id.startsWith('sentido-')), [c]);
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Card title="VII. Observaciones">
        {recordatorios.map(r => <Notice key={r.id} tone="warn">{r.message}</Notice>)}
        <Field path="c.observaciones" label="Observaciones" kind="textarea" rows={8} insertable />
      </Card>
      <Card title="VIII. Anexos">
        <ListEditor path="c.anexos" placeholder="ej. Acta de intervención policial (01 folio)" addLabel="Agregar anexo" />
      </Card>
    </div>
  );
}
