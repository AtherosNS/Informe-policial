import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import { useSiatStore } from '../../store/useSiatStore';
import { Settings } from '../../types';
import { pickImage } from '../../lib/caseIO';
import { ESCUDO_DEFAULT } from '../../assets/escudoDefault';
import { Card, Notice } from '../ui/Field';

function Input({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <div className="mb-3">
      <label className="field-label">{label}</label>
      <input className="field-input" value={value} onChange={e => onChange(e.target.value)} />
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}

export default function SectionConfig() {
  const s = useSiatStore(st => st.settings);
  const updateSettings = useSiatStore(st => st.updateSettings);
  const clearAllData = useSiatStore(st => st.clearAllData);
  const set = (p: Partial<Settings>) => updateSettings(p);
  const escudo = s.escudo ?? { ...ESCUDO_DEFAULT, tipo: 'png' as const };

  const subir = async () => {
    try { set({ escudo: { ...(await pickImage()) } }); } catch (e) { if ((e as Error).message !== 'Sin archivo') alert((e as Error).message); }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <Card title="Encabezado (solo primera página)">
        <div className="flex items-start gap-4 mb-4">
          <div className="text-center border rounded p-3 bg-white w-48 shrink-0">
            {s.usar_escudo && <img src={`data:image/${escudo.tipo === 'jpg' ? 'jpeg' : 'png'};base64,${escudo.base64}`} alt="Escudo" className="h-12 mx-auto mb-1" />}
            {s.encabezado.map((l, i) => <p key={i} className="text-[8px] font-bold leading-tight">{l}</p>)}
          </div>
          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.usar_escudo} onChange={e => set({ usar_escudo: e.target.checked })} /> Incluir escudo</label>
            <button className="btn-secondary text-xs" onClick={subir}><ImagePlus size={13} /> Cargar otra imagen</button>
            {s.escudo && <button className="btn-ghost text-xs" onClick={() => set({ escudo: null })}><RotateCcw size={12} /> Usar el de la plantilla</button>}
          </div>
        </div>
        {s.encabezado.map((l, i) => (
          <Input key={i} label={`Línea ${i + 1}`} value={l}
            onChange={v => set({ encabezado: s.encabezado.map((x, k) => (k === i ? v : x)) as Settings['encabezado'] })} />
        ))}
      </Card>

      <Card title="Textos del informe">
        <Input label="Título de la sección" value={s.titulo_seccion} onChange={v => set({ titulo_seccion: v })} />
        <Input label="Sufijo del número de informe" value={s.sufijo_informe} onChange={v => set({ sufijo_informe: v })}
          hint={`Resultado: INFORME POLICIAL N.º 125-2025-${s.sufijo_informe}`} />
        <Input label="Dependencia (texto de la ITP)" value={s.dependencia} onChange={v => set({ dependencia: v })}
          hint="«…investigación de accidentes de tránsito de la CPNP Bellavista…»" />
        <Input label="Ciudad de la firma" value={s.ciudad_firma} onChange={v => set({ ciudad_firma: v })} hint="«La Esperanza, 15AGO2025.»" />
      </Card>

      <Card title="Almacenamiento local">
        <Notice tone="info">Al ejecutar la aplicación con npm run dev o npm start, casos, catálogos y configuración se guardan en una base SQLite local del equipo (server/data/siat.db). No se envían a internet. En modo portable abierto como archivo, se usa el almacenamiento del navegador.</Notice>
        <button className="btn-danger" onClick={async () => {
          if (!confirm('¿BORRAR TODOS los casos, catálogos y configuración local? Esta acción no se puede deshacer.')) return;
          if (!confirm('Confirme nuevamente: se eliminarán todos los datos locales.')) return;
          await clearAllData();
        }}><Trash2 size={14} /> Borrar todos los datos locales</button>
      </Card>
    </div>
  );
}
