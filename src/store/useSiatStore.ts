import { create } from 'zustand';
import { CaseData, Catalogos, OriginType, ParsedProposal, Settings, UTType } from '../types';
import { kvClearAll, kvGet, kvSet, uid } from '../lib/idb';
import { defaultCatalogos, defaultSettings, newCase, newUT, normalizeCase } from './defaults';
import { sectionForPath } from './paths';
import { applyProposal, assign, ensureUnits } from './apply';
import type { ParseResult } from '../parser/actaParser';

const K_CASES = 'cases';
const K_ACTIVE = 'active';
const K_SETTINGS = 'settings';
const K_CATALOGOS = 'catalogos';
const K_PRIVACY = 'privacy_ack';

interface SiatState {
  ready: boolean;
  cases: CaseData[];
  activeId: string | null;
  settings: Settings;
  catalogos: Catalogos;
  privacyAck: boolean;
  activeSection: string;
  /** Campo al que se pidió saltar (Pendientes / Vista previa). */
  focusPath: string | null;
  savedAt: number;

  init: () => Promise<void>;
  ackPrivacy: () => void;

  createCase: () => void;
  openCase: (id: string) => void;
  duplicateCase: (id: string) => void;
  deleteCase: (id: string) => void;
  importCase: (data: CaseData) => void;
  clearAllData: () => Promise<void>;

  /** Transformación genérica del caso activo. */
  update: (fn: (c: CaseData) => CaseData) => void;
  /** Asigna un campo por ruta y registra su origen ('manual' por defecto). */
  setField: (path: string, value: unknown, origin?: OriginType) => void;

  addUT: (tipo: UTType) => void;
  removeUT: (id: string) => void;
  moveUT: (from: number, to: number) => void;
  duplicateUT: (id: string) => void;
  ensureUnits: (tipos: UTType[]) => void;

  setParseResult: (r: ParseResult) => void;
  updateProposal: (id: string, partial: Partial<ParsedProposal>) => void;
  acceptProposal: (id: string) => string | null; // devuelve error o null
  discardProposal: (id: string) => void;
  acceptAllHigh: () => number;

  updateSettings: (partial: Partial<Settings>) => void;
  updateCatalogos: (partial: Partial<Catalogos>) => void;

  goTo: (section: string) => void;
  goToField: (path: string) => void;
  clearFocus: () => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave(get: () => SiatState, set: (p: Partial<SiatState>) => void) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    await kvSet(K_ACTIVE, get().activeId);
    await kvSet(K_CASES, get().cases);
    set({ savedAt: Date.now() });
  }, 300);
}

const renumber = (c: CaseData): CaseData => ({ ...c, unidades: c.unidades.map((u, i) => ({ ...u, numero: i + 1 })) });

export const useSiatStore = create<SiatState>((set, get) => {
  const mutateActive = (fn: (c: CaseData) => CaseData) => {
    const { cases, activeId } = get();
    if (!activeId) return;
    set({
      cases: cases.map(c => (c.id === activeId ? { ...fn(c), updatedAt: new Date().toISOString() } : c)),
    });
    scheduleSave(get, set);
  };

  return {
    ready: false,
    cases: [],
    activeId: null,
    settings: defaultSettings(),
    catalogos: defaultCatalogos(),
    privacyAck: false,
    activeSection: 'acta',
    focusPath: null,
    savedAt: 0,

    init: async () => {
      const [cases, active, settings, catalogos, privacy] = await Promise.all([
        kvGet<CaseData[]>(K_CASES),
        kvGet<string | null>(K_ACTIVE),
        kvGet<Settings>(K_SETTINGS),
        kvGet<Catalogos>(K_CATALOGOS),
        kvGet<boolean>(K_PRIVACY),
      ]);
      let list = (cases ?? []).map(normalizeCase);
      if (list.length === 0) list = [newCase()];
      const activeId = list.some(c => c.id === active) ? active! : list[0].id;
      set({
        ready: true,
        cases: list,
        activeId,
        settings: { ...defaultSettings(), ...(settings ?? {}) },
        catalogos: { ...defaultCatalogos(), ...(catalogos ?? {}) },
        privacyAck: !!privacy,
      });
      scheduleSave(get, set);
    },

    ackPrivacy: () => {
      set({ privacyAck: true });
      void kvSet(K_PRIVACY, true);
    },

    createCase: () => {
      const c = newCase();
      set({ cases: [...get().cases, c], activeId: c.id, activeSection: 'acta' });
      scheduleSave(get, set);
    },
    openCase: id => {
      set({ activeId: id });
      scheduleSave(get, set);
    },
    duplicateCase: id => {
      const src = get().cases.find(c => c.id === id);
      if (!src) return;
      const now = new Date().toISOString();
      const dup: CaseData = { ...structuredClone(src), id: uid(), createdAt: now, updatedAt: now };
      dup.n_informe = src.n_informe ? `${src.n_informe} (copia)` : '';
      set({ cases: [...get().cases, dup], activeId: dup.id });
      scheduleSave(get, set);
    },
    deleteCase: id => {
      let list = get().cases.filter(c => c.id !== id);
      if (list.length === 0) list = [newCase()];
      const activeId = get().activeId === id ? list[0].id : get().activeId;
      set({ cases: list, activeId });
      scheduleSave(get, set);
    },
    importCase: data => {
      const c = normalizeCase(data);
      const exists = get().cases.some(x => x.id === c.id);
      set({
        cases: exists ? get().cases.map(x => (x.id === c.id ? c : x)) : [...get().cases, c],
        activeId: c.id,
      });
      scheduleSave(get, set);
    },
    clearAllData: async () => {
      if (saveTimer) clearTimeout(saveTimer);
      await kvClearAll();
      const c = newCase();
      set({
        cases: [c], activeId: c.id, settings: defaultSettings(), catalogos: defaultCatalogos(),
        privacyAck: false, activeSection: 'acta',
      });
    },

    update: fn => mutateActive(fn),
    setField: (path, value, origin = 'manual') => mutateActive(c => assign(c, path, value, origin)),

    addUT: tipo => mutateActive(c => renumber({ ...c, unidades: [...c.unidades, newUT(c.unidades.length + 1, tipo)] })),
    removeUT: id => mutateActive(c => renumber({ ...c, unidades: c.unidades.filter(u => u.id !== id) })),
    moveUT: (from, to) =>
      mutateActive(c => {
        if (to < 0 || to >= c.unidades.length) return c;
        const arr = [...c.unidades];
        const [it] = arr.splice(from, 1);
        arr.splice(to, 0, it);
        return renumber({ ...c, unidades: arr });
      }),
    duplicateUT: id =>
      mutateActive(c => {
        const idx = c.unidades.findIndex(u => u.id === id);
        if (idx < 0) return c;
        const src = c.unidades[idx];
        const dup = { ...structuredClone(src), id: uid(), ocupantes: src.ocupantes.map(o => ({ ...o, id: uid() })) };
        const arr = [...c.unidades];
        arr.splice(idx + 1, 0, dup);
        return renumber({ ...c, unidades: arr });
      }),

    ensureUnits: tipos => mutateActive(c => ensureUnits(c, tipos)),

    setParseResult: r =>
      mutateActive(c => ({
        ...c,
        propuestas: r.proposals,
        propuestas_texto: r.text,
        pistas_clase_accidente: r.accidentTypeHints,
      })),

    updateProposal: (id, partial) =>
      mutateActive(c => ({ ...c, propuestas: c.propuestas.map(p => (p.id === id ? { ...p, ...partial } : p)) })),

    acceptProposal: id => {
      const c = get().cases.find(x => x.id === get().activeId);
      const p = c?.propuestas.find(x => x.id === id);
      if (!c || !p) return 'Propuesta no encontrada';
      const res = applyProposal(c, p);
      if (typeof res === 'string') return res;
      mutateActive(() => res);
      return null;
    },

    discardProposal: id => get().updateProposal(id, { status: 'descartado' }),

    acceptAllHigh: () => {
      const c = get().cases.find(x => x.id === get().activeId);
      if (!c) return 0;
      let n = 0;
      c.propuestas
        .filter(p => p.status === 'pendiente' && p.confidence === 'alta' && !p.candidates?.length)
        .forEach(p => { if (get().acceptProposal(p.id) === null) n++; });
      return n;
    },

    updateSettings: partial => {
      const settings = { ...get().settings, ...partial };
      set({ settings });
      void kvSet(K_SETTINGS, settings);
    },
    updateCatalogos: partial => {
      const catalogos = { ...get().catalogos, ...partial };
      set({ catalogos });
      void kvSet(K_CATALOGOS, catalogos);
    },

    goTo: section => set({ activeSection: section, focusPath: null }),
    goToField: path => set({ activeSection: sectionForPath(path), focusPath: path }),
    clearFocus: () => set({ focusPath: null }),
  };
});

/** Caso activo (siempre definido una vez que `ready` es true). */
export function useActiveCase(): CaseData {
  return useSiatStore(s => s.cases.find(c => c.id === s.activeId) ?? s.cases[0]);
}
