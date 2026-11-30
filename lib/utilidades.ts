/**
 * DesignConia — utilidades puras compartidas en la capa de dominio.
 * Sin dependencias de React, red, almacenamiento ni Node.
 */

export function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** ¿El texto tiene contenido real y no es un marcador pendiente? */
export function textoReal(v: string, marcadorPendiente = "[por definir]"): boolean {
  const t = v.trim();
  return Boolean(t) && t !== marcadorPendiente;
}

/** Normaliza texto sin tildes, en minúsculas y con un solo espacio. */
export function claveSinTildes(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Hash FNV-1a de 32 bits en base36 de 7 caracteres. */
export function fnv1a32(semilla: string, inicio = 0x811c9dc5): string {
  let hash = inicio >>> 0;
  for (let i = 0; i < semilla.length; i++) {
    hash = Math.imul(hash ^ semilla.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(7, "0");
}

/** Doble FNV-1a determinista en navegador y Node. */
export function sufijoDeterminista(semilla: string): string {
  return `${fnv1a32(semilla, 0x811c9dc5)}${fnv1a32(semilla, 0x9e3779b9)}`;
}

/** Clonación profunda segura para objetos de dominio serializables. */
export function clonarJson<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

/** Descarta esquemas peligrosos de URL como `javascript:` o `data:`. */
export function normalizarUrlSegura(urlCruda: string): string {
  const limpia = urlCruda.trim();
  return /^\s*(?:javascript|data|vbscript):/i.test(limpia) ? "" : limpia;
}

/** Tamaño exacto en bytes UTF-8 sin depender de `Buffer`. */
export function longitudBytesUtf8(texto: string): number {
  return new TextEncoder().encode(texto).length;
}
