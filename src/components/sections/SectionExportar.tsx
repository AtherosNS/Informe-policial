import React from 'react';
import { saveAs } from 'file-saver';
import { FileDown, Loader2 } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { docxFileName, generateDocxBlob, resolvedBlocks } from '../../docx/renderDocx';
import { useReportFields } from '../../report/useReport';
import { validateCaseData } from '../../utils/validationUtils';
import { Card, Notice } from '../ui/Field';
import ReportPreview from '../ReportPreview';

export default function SectionExportar() {
  const c = useActiveCase();
  const settings = useSiatStore(s => s.settings);
  const update = useSiatStore(s => s.update);
  const goTo = useSiatStore(s => s.goTo);
  const fields = useReportFields();
  const [busy, setBusy] = React.useState(false);
  const [asExport, setAsExport] = React.useState(false);
  const pend = fields.filter(f => !f.filled && !f.optional).length;
  const avisos = React.useMemo(() => validateCaseData(c).filter(i => i.level === 'warning').length, [c]);
  const blocks = React.useMemo(() => resolvedBlocks(c, settings, asExport ? c.dejar_pendientes_marcados : true), [c, settings, asExport]);

  const exportar = async () => {
    setBusy(true);
    try {
      saveAs(await generateDocxBlob(c, settings), docxFileName(c));
    } catch (e) {
      alert(`No se pudo generar el documento: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <Card title="Exportar a Word (.docx)">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1 space-y-2">
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <input type="checkbox" className="mt-1" checked={c.dejar_pendientes_marcados} onChange={e => update(cur => ({ ...cur, dejar_pendientes_marcados: e.target.checked }))} />
              <span>
                <strong>Dejar pendientes marcados</strong><br />
                <span className="text-xs text-slate-600">
                  {c.dejar_pendientes_marcados
                    ? 'Cada dato vacío sale como {{NOMBRE_DEL_CAMPO}} resaltado en amarillo, para completarlo en Word.'
                    : 'Los datos vacíos se omiten limpiamente: sin etiquetas, sin líneas vacías y sin títulos sin contenido.'}
                </span>
              </span>
            </label>
            <p className="text-xs text-slate-600">
              {pend > 0 ? <><strong className="text-yellow-700">{pend}</strong> dato(s) pendiente(s). </> : 'Sin datos pendientes. '}
              {avisos > 0 && <><strong className="text-red-700">{avisos}</strong> aviso(s) de validación. </>}
              {(pend > 0 || avisos > 0) && <button className="underline" onClick={() => goTo('pendientes')}>Revisar</button>}
            </p>
          </div>
          <button className="btn-primary text-base px-6 py-3 justify-center" onClick={exportar} disabled={busy}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <FileDown size={18} />} Descargar {docxFileName(c)}
          </button>
        </div>
      </Card>

      <Card title="Vista previa" actions={
        <label className="text-xs flex items-center gap-1">
          <input type="checkbox" checked={asExport} onChange={e => setAsExport(e.target.checked)} /> Ver tal como se exportará
        </label>
      }>
        <Notice tone="info">Los pendientes aparecen en amarillo: haga clic para ir al campo. Los textos de análisis (subrayado punteado al pasar el cursor) se editan aquí mismo con un clic.</Notice>
        <ReportPreview blocks={blocks} />
      </Card>
    </div>
  );
}
