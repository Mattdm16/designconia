/**
 * DesignConia — clave de IA aportada por el docente (BYOK).
 *
 * La clave vive solo en la memoria de la pestaña, con espejo en
 * sessionStorage para sobrevivir recargas. Nunca va a localStorage (que
 * persiste entre sesiones), nunca viaja en copias, exportaciones ni analítica,
 * y el servidor la usa solo de forma transitoria para llamar al proveedor.
 *
 * Sin ventana (pruebas Node), se usa un respaldo en memoria del módulo.
 */

import { normalizarClave } from "./errores.ts";

export const CLAVE_SESION_CLAVE_IA = "designconia.claveIA";

let respaldoMemoria: string | null = null;

function hayAlmacenSesion(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.sessionStorage !== "undefined";
  } catch {
    return false;
  }
}

/** Lee la clave guardada en esta sesión, o null si no hay. */
export function leerClaveSesion(): string | null {
  if (hayAlmacenSesion()) {
    try {
      const v = window.sessionStorage.getItem(CLAVE_SESION_CLAVE_IA);
      return v && v.trim() ? v : null;
    } catch {
      return respaldoMemoria;
    }
  }
  return respaldoMemoria;
}

/** Guarda la clave solo para esta sesión. Lanza si está vacía o contiene caracteres no válidos. */
export function guardarClaveSesion(clave: string): void {
  const limpia = normalizarClave(clave);
  if (!limpia) throw new Error("La clave está vacía o tiene caracteres no válidos.");
  if (hayAlmacenSesion()) {
    try {
      window.sessionStorage.setItem(CLAVE_SESION_CLAVE_IA, limpia);
    } catch {
      respaldoMemoria = limpia;
    }
  } else {
    respaldoMemoria = limpia;
  }
}

/** Olvida la clave de la sesión (al cerrar sesión o borrarla). */
export function borrarClaveSesion(): void {
  respaldoMemoria = null;
  if (hayAlmacenSesion()) {
    try {
      window.sessionStorage.removeItem(CLAVE_SESION_CLAVE_IA);
    } catch {
      /* sin almacenamiento: basta con limpiar la memoria */
    }
  }
}

/**
 * Resuelve qué clave usar para una llamada: la del docente primero, la del
 * servidor después. Devuelve la clave y si es propia del docente.
 */
export function resolverClaveIA(
  claveDocente: unknown,
  claveServidor: unknown
): { clave: string | null; esPropia: boolean } {
  const propia = typeof claveDocente === "string" ? normalizarClave(claveDocente) : "";
  if (propia) return { clave: propia, esPropia: true };
  const entorno = typeof claveServidor === "string" ? normalizarClave(claveServidor) : "";
  if (entorno) return { clave: entorno, esPropia: false };
  return { clave: null, esPropia: false };
}
