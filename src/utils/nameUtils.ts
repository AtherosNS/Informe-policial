// Nombres en estilo "Nombres Propios APELLIDOS" (ej. Carlos Andrés RAMOS DIAZ).

export function capitalizeWord(word: string): string {
  if (!word) return '';
  const lower = word.toLocaleLowerCase('es-PE');
  return lower.charAt(0).toLocaleUpperCase('es-PE') + lower.slice(1);
}

export const capitalizeNames = (s: string) => s.trim().split(/\s+/).filter(Boolean).map(capitalizeWord).join(' ');

/**
 * Separa un nombre completo. Por convención, las `surnameWords` últimas palabras
 * son apellidos (2 por defecto); el usuario puede ajustarlo por nombres compuestos.
 */
export function formatFullName(rawName: string, surnameWords = 2): { nombres: string; apellidos: string } {
  const words = (rawName || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { nombres: '', apellidos: '' };
  if (words.length === 1) return { nombres: capitalizeWord(words[0]), apellidos: '' };
  const count = Math.max(1, Math.min(words.length - 1, surnameWords));
  const split = words.length - count;
  return {
    nombres: words.slice(0, split).map(capitalizeWord).join(' '),
    apellidos: words.slice(split).map(w => w.toLocaleUpperCase('es-PE')).join(' '),
  };
}

/** "Carlos Andrés" + "ramos diaz" → "Carlos Andrés RAMOS DIAZ". */
export function displayName(nombres: string, apellidos: string): string {
  return [capitalizeNames(nombres || ''), (apellidos || '').trim().toLocaleUpperCase('es-PE')].filter(Boolean).join(' ');
}
