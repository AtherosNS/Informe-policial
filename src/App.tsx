import React from 'react';
import { Menu } from 'lucide-react';
import { useActiveCase, useSiatStore } from './store/useSiatStore';
import Sidebar from './components/Sidebar';
import CaseManager from './components/CaseManager';
import PrivacyNotice from './components/PrivacyBanner';
import SectionActa from './components/sections/SectionActa';
import SectionDatos from './components/sections/SectionDatos';
import SectionUnidades from './components/sections/SectionUnidades';
import SectionVersiones from './components/sections/SectionVersiones';
import SectionAnalitica from './components/sections/SectionAnalitica';
import SectionConclusiones from './components/sections/SectionConclusiones';
import SectionObsAnexos from './components/sections/SectionObsAnexos';
import SectionPendientes from './components/sections/SectionPendientes';
import SectionExportar from './components/sections/SectionExportar';
import SectionPersonalizados from './components/sections/SectionPersonalizados';
import SectionCatalogos from './components/sections/SectionCatalogos';
import SectionConfig from './components/sections/SectionConfig';
import { sensitiveFlags } from './utils/validationUtils';

const SECTIONS: Record<string, () => React.ReactElement> = {
  acta: SectionActa,
  datos: SectionDatos,
  unidades: SectionUnidades,
  versiones: SectionVersiones,
  analitica: SectionAnalitica,
  conclusiones: SectionConclusiones,
  obs_anexos: SectionObsAnexos,
  personalizados: SectionPersonalizados,
  pendientes: SectionPendientes,
  exportar: SectionExportar,
  catalogos: SectionCatalogos,
  config: SectionConfig,
};

function SensitiveReminder() {
  const c = useActiveCase();
  const { menor, fallecido } = sensitiveFlags(c);
  if (!menor && !fallecido) return null;
  const que = [menor && 'menores de edad', fallecido && 'personas fallecidas'].filter(Boolean).join(' y ');
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-1.5 text-xs text-amber-900 shrink-0">
      Este caso involucra {que}. Maneje la información con especial cuidado y compártala solo por canales oficiales.
    </div>
  );
}

export default function App() {
  const ready = useSiatStore(s => s.ready);
  const activeSection = useSiatStore(s => s.activeSection);
  const savedAt = useSiatStore(s => s.savedAt);
  const [navOpen, setNavOpen] = React.useState(false);
  const mainRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => { void useSiatStore.getState().init(); }, []);
  React.useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); setNavOpen(false); }, [activeSection]);

  if (!ready) {
    return <div className="h-screen flex items-center justify-center text-sm text-slate-500">Cargando datos locales…</div>;
  }
  const Section = SECTIONS[activeSection] ?? SectionActa;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button className="btn-ghost lg:hidden px-2" onClick={() => setNavOpen(true)} aria-label="Abrir menú"><Menu size={18} /></button>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-siat-800 truncate">SIAT · Generador de Informe Policial</h1>
              <p className="text-[11px] text-slate-500">
                Datos locales · almacenamiento en este equipo
                {savedAt > 0 && <> · guardado {new Date(savedAt).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</>}
              </p>
            </div>
          </div>
          <CaseManager />
        </header>
        <SensitiveReminder />
        <main ref={mainRef} className="flex-1 overflow-y-auto p-3 sm:p-6">
          <Section />
        </main>
      </div>
      <PrivacyNotice />
    </div>
  );
}
