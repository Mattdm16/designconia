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
import {
  inferirProveedorPorClave,
  normalizarModeloIA,
  obtenerProveedorIA,
  type ProveedorIAId
} from "./proveedorIA.ts";

export const CLAVE_SESION_CLAVE_IA = "designconia.claveIA";
export const CLAVE_SESION_CONFIG_IA = "designconia.configIA";

export type ConfigIASesion = {
  clave: string;
  proveedor: ProveedorIAId;
  modelo?: string;
  urlBase?: string;
};

let respaldoMemoria: string | null = null;
let respaldoConfigMemoria: ConfigIASesion | null = null;

function hayAlmacenSesion(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.sessionStorage !== "undefined";
  } catch {
    return false;
  }
}

/** Lee la clave guardada en esta sesión, o null si no hay. */
export function leerClaveSesion(): string | null {
  const cfg = leerConfigIASesion();
  if (cfg?.clave) return cfg.clave;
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

/** Lee la configuración completa de IA guardada en esta sesión (clave + proveedor + modelo + URL). */
export function leerConfigIASesion(): ConfigIASesion | null {
  if (hayAlmacenSesion()) {
    try {
      const raw = window.sessionStorage.getItem(CLAVE_SESION_CONFIG_IA);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ConfigIASesion> | null;
        const clave = parsed && typeof parsed.clave === "string" ? normalizarClave(parsed.clave) : "";
        if (clave) {
          const proveedor =
            obtenerProveedorIA(parsed?.proveedor)?.id ?? inferirProveedorPorClave(clave) ?? "deepseek";
          const modelo = normalizarModeloIA(parsed?.modelo);
          const urlBase = typeof parsed?.urlBase === "string" ? parsed.urlBase.trim() : "";
          return {
            clave,
            proveedor,
            ...(modelo ? { modelo } : {}),
            ...(urlBase ? { urlBase } : {})
          };
        }
      }
      const soloClave = window.sessionStorage.getItem(CLAVE_SESION_CLAVE_IA);
      const limpia = normalizarClave(soloClave ?? undefined);
      if (limpia) {
        return {
          clave: limpia,
          proveedor: inferirProveedorPorClave(limpia) ?? "deepseek"
        };
      }
      return null;
    } catch {
      return respaldoConfigMemoria;
    }
  }
  if (respaldoConfigMemoria) return respaldoConfigMemoria;
  if (respaldoMemoria) {
    return {
      clave: respaldoMemoria,
      proveedor: inferirProveedorPorClave(respaldoMemoria) ?? "deepseek"
    };
  }
  return null;
}

/** Guarda proveedor, modelo, URL opcional y clave solo para esta sesión. */
export function guardarConfigIASesion(config: {
  clave: string;
  proveedor?: ProveedorIAId;
  modelo?: string;
  urlBase?: string;
}): ConfigIASesion {
  const limpia = normalizarClave(config.clave);
  if (!limpia) throw new Error("La clave está vacía o tiene caracteres no válidos.");
  const proveedor =
    obtenerProveedorIA(config.proveedor)?.id ?? inferirProveedorPorClave(limpia) ?? "deepseek";
  const modelo = normalizarModeloIA(config.modelo);
  const urlBase = typeof config.urlBase === "string" ? config.urlBase.trim() : "";
  const normalizada: ConfigIASesion = {
    clave: limpia,
    proveedor,
    ...(modelo ? { modelo } : {}),
    ...(proveedor === "custom" && urlBase ? { urlBase } : {})
  };
  respaldoMemoria = limpia;
  respaldoConfigMemoria = normalizada;
  if (hayAlmacenSesion()) {
    try {
      window.sessionStorage.setItem(CLAVE_SESION_CLAVE_IA, limpia);
      window.sessionStorage.setItem(CLAVE_SESION_CONFIG_IA, JSON.stringify(normalizada));
    } catch {
      /* respaldo en memoria ya actualizado */
    }
  }
  return normalizada;
}

/** Guarda la clave solo para esta sesión. Lanza si está vacía o contiene caracteres no válidos. */
export function guardarClaveSesion(clave: string): void {
  guardarConfigIASesion({ clave });
}

/** Olvida la clave y configuración de IA de la sesión (al cerrar sesión o borrarla). */
export function borrarClaveSesion(): void {
  respaldoMemoria = null;
  respaldoConfigMemoria = null;
  if (hayAlmacenSesion()) {
    try {
      window.sessionStorage.removeItem(CLAVE_SESION_CLAVE_IA);
      window.sessionStorage.removeItem(CLAVE_SESION_CONFIG_IA);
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
