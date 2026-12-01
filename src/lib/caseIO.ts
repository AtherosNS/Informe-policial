// Exportar / importar casos y catálogos en JSON (respaldo o cambio de equipo).
import { z } from 'zod';
import { saveAs } from 'file-saver';
import { CaseData, Catalogos } from '../types';
import { normalizeCase } from '../store/defaults';

const utSchema = z.object({
  id: z.string(),
  tipo: z.enum(['vehiculo', 'motocicleta_menor', 'peaton', 'otro']),
}).passthrough();

const caseSchema = z.object({
  id: z.string(),
  unidades: z.array(utSchema),
  campos_personalizados: z.array(z.object({ id: z.string(), etiqueta: z.string() }).passthrough()).optional(),
}).passthrough();

const fileSchema = z.object({ formato: z.literal('siat-caso'), version: z.number(), caso: caseSchema });

export function downloadJson(data: unknown, filename: string) {
  saveAs(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }), filename);
}

export function exportCaseFile(c: CaseData) {
  const name = c.n_informe ? `${c.n_informe}-${c.anio}` : c.id.slice(0, 8);
  downloadJson({ formato: 'siat-caso', version: 1, exportado: new Date().toISOString(), caso: c }, `caso_siat_${name.replace(/[^\w-]+/g, '_')}.json`);
}

/** Valida y normaliza un caso importado. Lanza un Error legible si no es válido. */
export function parseCaseFile(text: string): CaseData {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('El archivo no es un JSON válido.'); }
  const wrapped = fileSchema.safeParse(raw);
  const inner = wrapped.success ? wrapped.data.caso : raw;
  const res = caseSchema.safeParse(inner);
  if (!res.success) throw new Error('El archivo no corresponde a un caso del Generador SIAT.');
  return normalizeCase(res.data as unknown as Partial<CaseData>);
}

const rntSchema = z.array(z.object({
  id: z.string().optional(),
  articulo: z.string(),
  titulo: z.string().default(''),
  texto: z.string().default(''),
}));

const catalogSchema = z.object({
  formato: z.literal('siat-catalogos').optional(),
  catalogos: z.object({
    clases_accidente: z.array(z.string()).optional(),
    consecuencias: z.array(z.string()).optional(),
    categorias: z.array(z.string()).optional(),
    carrocerias: z.array(z.string()).optional(),
    grados_instruccion: z.array(z.string()).optional(),
    estados_civiles: z.array(z.string()).optional(),
    clases_via: z.array(z.string()).optional(),
    zonas: z.array(z.string()).optional(),
    situaciones: z.array(z.string()).optional(),
    rnt: rntSchema.optional(),
  }),
});

export function exportCatalogFile(cat: Catalogos) {
  downloadJson({ formato: 'siat-catalogos', version: 1, catalogos: cat }, 'catalogos_siat.json');
}

/** Acepta el archivo completo de catálogos o solo un arreglo de infracciones RNT. */
export function parseCatalogFile(text: string): Partial<Catalogos> {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('El archivo no es un JSON válido.'); }
  const asRnt = rntSchema.safeParse(raw);
  const withId = (l: z.infer<typeof rntSchema>) => l.map((r, i) => ({ id: r.id ?? `rnt-${Date.now()}-${i}`, articulo: r.articulo, titulo: r.titulo, texto: r.texto }));
  if (asRnt.success) return { rnt: withId(asRnt.data) };
  const res = catalogSchema.safeParse(raw);
  if (!res.success) throw new Error('Formato de catálogo no reconocido.');
  const { rnt, ...rest } = res.data.catalogos;
  return { ...rest, ...(rnt ? { rnt: withId(rnt) } : {}) } as Partial<Catalogos>;
}

export function pickTextFile(accept: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return reject(new Error('Sin archivo'));
      f.text().then(resolve, reject);
    };
    input.click();
  });
}

/** Lee una imagen local como base64 con sus dimensiones. */
export function pickImage(): Promise<{ base64: string; tipo: 'png' | 'jpg'; width: number; height: number; nombre: string }> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return reject(new Error('Sin archivo'));
      if (f.size > 6 * 1024 * 1024) return reject(new Error('La imagen supera 6 MB.'));
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result);
        const img = new Image();
        img.onload = () => resolve({
          base64: url.split(',')[1], tipo: f.type === 'image/png' ? 'png' : 'jpg',
          width: img.naturalWidth, height: img.naturalHeight, nombre: f.name,
        });
        img.onerror = () => reject(new Error('No se pudo leer la imagen.'));
        img.src = url;
      };
      reader.readAsDataURL(f);
    };
    input.click();
  });
}
