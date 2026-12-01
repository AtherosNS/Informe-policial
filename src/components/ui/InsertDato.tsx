import React from 'react';
import { ListPlus } from 'lucide-react';
import { useActiveCase, useSiatStore } from '../../store/useSiatStore';
import { getByPath } from '../../store/paths';
import { CaseData } from '../../types';
import { displayName } from '../../utils/nameUtils';

interface Item { group: string; label: string; value: string }

/** Datos ya capturados que pueden insertarse en los textos de análisis (nunca conclusiones). */
export function insertableData(c: CaseData): Item[] {
  const items: Item[] = [];
  const add = (group: string, label: string, value: string) => { if (value && value.trim()) items.push({ group, label, value: value.trim() }); };
  add('Accidente', 'Clase de accidente', c.clase_accidente);
  add('Accidente', 'Lugar', c.lugar);
  add('Accidente', 'Fecha del accidente', c.fecha_accidente);
  add('Accidente', 'Hora del accidente', c.hora_accidente);
  add('Accidente', 'Jurisdicción', c.jurisdiccion);
  add('Vía', 'Configuración de la vía', c.via_configuracion);
  c.vias_medidas.forEach(v => v.medidas.forEach(m => add('Vía', `Medida – ${v.nombre_via || 'vía'}`, m)));
  c.unidades.forEach(u => {
    const g = `UT-${u.numero}`;
    add(g, 'Referencia', `UT-${u.numero}`);
    add(g, 'Placa', u.placa);
    add(g, u.tipo === 'peaton' ? 'Peatón' : 'Conductor', displayName(u.nombres, u.apellidos));
    add(g, 'Edad', u.edad ? `${u.edad} años` : '');
    add(g, 'DNI', u.dni);
    add(g, 'Vehículo', [u.carroceria.toLocaleLowerCase('es-PE'), u.marca, u.modelo].filter(Boolean).join(' '));
    add(g, 'Vía de circulación', u.via_circulacion);
    add(g, 'Sentido de circulación', u.sentido_circulacion_definitivo || u.sentido_circulacion_acta);
    add(g, 'Resultado de dosaje', u.dosaje_resultado);
    add(g, 'Certificado de dosaje', u.dosaje_nro ? `Certificado de Dosaje Etílico N° ${u.dosaje_nro}` : '');
    add(g, 'Velocidad', u.velocidad);
    add(g, 'Posición final', u.posicion_final);
    add(g, 'Daños (acta)', u.danos_preliminares_acta);
  });
  c.campos_personalizados.forEach(f => {
    if (f.ubicacion === 'marcador' && f.marcador) items.push({ group: 'Campos personalizados', label: `${f.etiqueta} (marcador)`, value: `{{${f.marcador}}}` });
  });
  return items;
}

export default function InsertDato({ targetRef, path }: { targetRef: React.RefObject<HTMLTextAreaElement | null>; path: string }) {
  const c = useActiveCase();
  const setField = useSiatStore(s => s.setField);
  const [open, setOpen] = React.useState(false);
  const items = open ? insertableData(c) : [];
  const groups = [...new Set(items.map(i => i.group))];

  const insert = (text: string) => {
    const el = targetRef.current;
    const cur = String(getByPath(c, path) ?? '');
    const s = el?.selectionStart ?? cur.length;
    const e = el?.selectionEnd ?? cur.length;
    const next = cur.slice(0, s) + text + cur.slice(e);
    setField(path, next);
    setOpen(false);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(s + text.length, s + text.length);
    });
  };

  return (
    <div className="relative">
      <button type="button" className="btn-ghost text-xs py-0.5 px-2" onClick={() => setOpen(o => !o)} title="Insertar un dato ya capturado">
        <ListPlus size={13} /> Insertar dato
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-1 w-80 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-md shadow-lg py-1">
            {items.length === 0 && <p className="px-3 py-2 text-xs text-slate-500">Aún no hay datos capturados.</p>}
            {groups.map(g => (
              <div key={g}>
                <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase text-slate-400">{g}</p>
                {items.filter(i => i.group === g).map((i, k) => (
                  <button key={k} type="button" onClick={() => insert(i.value)} className="w-full text-left px-3 py-1.5 text-xs hover:bg-siat-50">
                    <span className="text-slate-500">{i.label}: </span><span className="text-slate-900">{i.value.length > 70 ? i.value.slice(0, 70) + '…' : i.value}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
