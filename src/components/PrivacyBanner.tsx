import { ShieldCheck } from 'lucide-react';
import { useSiatStore } from '../store/useSiatStore';

/** Aviso de primer uso sobre almacenamiento local. */
export default function PrivacyNotice() {
  const ack = useSiatStore(s => s.privacyAck);
  const ackPrivacy = useSiatStore(s => s.ackPrivacy);
  if (ack) return null;
  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full p-6" role="dialog" aria-modal="true" aria-labelledby="priv-title">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="text-siat-700" size={22} />
          <h2 id="priv-title" className="text-base font-semibold text-siat-800">Sus datos no salen de este equipo</h2>
        </div>
        <ul className="text-sm text-slate-700 space-y-2 list-disc pl-5 mb-4">
          <li>Los nombres, DNI, domicilios, diagnósticos y declaraciones se guardan en una base SQLite <strong>en este equipo</strong> cuando se ejecuta el servidor local.</li>
          <li>El servidor escucha solo en este equipo y no transmite información a internet. El modo portable guarda en el navegador.</li>
          <li>Use <em>Caso → Exportar caso (JSON)</em> para respaldar o trasladar un caso.</li>
          <li>En equipos compartidos, use <em>Configuración → Borrar todos los datos locales</em> al terminar.</li>
        </ul>
        <button className="btn-primary w-full justify-center" onClick={ackPrivacy}>Entendido</button>
      </div>
    </div>
  );
}
