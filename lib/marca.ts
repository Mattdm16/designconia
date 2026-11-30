/**
 * DesignConia — kit de marca institucional (logos, membretes y validación).
 * Reemplaza a la capa activa de `lib/diseno.ts` manteniendo compatibilidad total V3.
 */

import { esObjeto } from "./utilidades.ts";

export type FuenteDiseno = "serif" | "sans" | "mono";
export type NivelDiseno = "macro" | "meso" | "micro";
export type TipoActivo = "logo" | "logo_secundario" | "membrete" | "sello" | "marca_agua" | "imagen";

export type ActivoMarca = {
  id: string;
  nombre: string;
  tipo: TipoActivo;
  /** image/png, image/jpeg, image/webp o image/svg+xml. */
  mime: string;
  /** dataURL listo para mostrar. */
  dataUrl: string;
  tamanoBytes: number;
};

export type BrandKit = {
  id: string;
  nombre: string;
  colores: { primario: string; secundario: string; acento: string };
  fuenteTitulos: FuenteDiseno;
  fuenteCuerpo: FuenteDiseno;
  activos: ActivoMarca[];
};

export const MIMES_IMAGEN = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

export const TOPE_ACTIVO_BYTES = 1024 * 1024; // 1 MB por archivo
export const TOPE_KIT_BYTES = 3 * 1024 * 1024; // 3 MB por kit

const MAX_DATAURL_ACTIVO_CHARS = Math.ceil(TOPE_ACTIVO_BYTES * 1.4) + 128;
const MAX_DATAURL_KIT_CHARS = Math.ceil(TOPE_KIT_BYTES * 1.4) + 1024;
const TIPOS_ACTIVO: readonly string[] = ["logo", "logo_secundario", "membrete", "sello", "marca_agua", "imagen"];

/** Kit de marca inicial: sin activos, listo para cargar el logo. */
export function brandKitPorDefecto(): BrandKit {
  return {
    id: "kit-institucional",
    nombre: "Identidad institucional",
    colores: { primario: "#392525", secundario: "#6B3226", acento: "#B25D3E" },
    fuenteTitulos: "serif",
    fuenteCuerpo: "sans",
    activos: []
  };
}

/** Valida un archivo antes de aceptarlo en el kit. No lo almacena. */
export function validarActivo(
  nombre: string,
  mime: string,
  tamanoBytes: number
): { ok: true } | { ok: false; motivo: string } {
  if (!MIMES_IMAGEN.includes(mime)) {
    return { ok: false, motivo: `Formato no admitido (${mime || "desconocido"}). Usa PNG, JPG, WebP o SVG.` };
  }
  if (!Number.isFinite(tamanoBytes) || tamanoBytes <= 0) {
    return { ok: false, motivo: "El archivo está vacío." };
  }
  if (tamanoBytes > TOPE_ACTIVO_BYTES) {
    return { ok: false, motivo: `“${nombre}” pesa más de 1 MB. Comprímelo antes de cargarlo.` };
  }
  return { ok: true };
}

function decodificarEntidadesXml(texto: string): string {
  return texto
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);?/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

/** Decodifica un dataURL de SVG sin depender de `Buffer` de Node. */
export function decodificarSvgDataUrl(dataUrl: string): string | null {
  try {
    const comma = dataUrl.indexOf(",");
    if (comma < 0) return null;
    const header = dataUrl.slice(0, comma).toLowerCase();
    const payload = dataUrl.slice(comma + 1);
    if (header.includes(";base64")) {
      const bin = atob(payload);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return decodeURIComponent(payload);
  } catch {
    return null;
  }
}

/** Rechaza SVG con contenido activo, referencias externas o elementos peligrosos. */
export function esSvgSeguro(textoSvg: string): boolean {
  if (!textoSvg || typeof textoSvg !== "string") return false;
  const normalizado = decodificarEntidadesXml(textoSvg);
  if (!/<svg[\s>]/i.test(normalizado)) return false;
  if (/<script|<foreignobject|<iframe|<object|<embed|<animate|<set|<handler|<listener/i.test(normalizado)) {
    return false;
  }
  if (/\bon[a-z]+\s*=|javascript:|vbscript:|data:text\/html/i.test(normalizado)) return false;
  if (/@import/i.test(normalizado)) return false;
  if (/(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/|data:)/i.test(normalizado)) return false;
  if (/url\s*\(\s*["']?\s*(?:https?:|\/\/|data:)/i.test(normalizado)) return false;
  return true;
}

export function tamanoActivosKit(kit: BrandKit): number {
  return kit.activos.reduce((a, x) => a + (Number.isFinite(x.tamanoBytes) ? x.tamanoBytes : 0), 0);
}

function esActivoMarcaValido(a: unknown): boolean {
  if (!esObjeto(a)) return false;
  if (typeof a.id !== "string" || !a.id.trim() || typeof a.nombre !== "string") return false;
  if (a.tipo !== undefined && !TIPOS_ACTIVO.includes(a.tipo as string)) return false;
  if (typeof a.mime !== "string" || !MIMES_IMAGEN.includes(a.mime)) return false;
  if (
    typeof a.tamanoBytes !== "number" ||
    !Number.isFinite(a.tamanoBytes) ||
    a.tamanoBytes <= 0 ||
    a.tamanoBytes > TOPE_ACTIVO_BYTES
  ) {
    return false;
  }
  if (
    typeof a.dataUrl !== "string" ||
    !a.dataUrl.startsWith(`data:${a.mime};`) ||
    a.dataUrl.length > MAX_DATAURL_ACTIVO_CHARS
  ) {
    return false;
  }
  if (a.mime === "image/svg+xml") {
    const svg = decodificarSvgDataUrl(a.dataUrl);
    if (!svg || !esSvgSeguro(svg)) return false;
  }
  return true;
}

export function esBrandKit(v: unknown): v is BrandKit {
  if (!esObjeto(v)) return false;
  if (
    typeof v.id !== "string" ||
    typeof v.nombre !== "string" ||
    !esObjeto(v.colores) ||
    !Array.isArray(v.activos) ||
    v.activos.length > 16
  ) {
    return false;
  }
  let sumaDataUrl = 0;
  let sumaDeclarada = 0;
  for (const a of v.activos as unknown[]) {
    if (!esActivoMarcaValido(a)) return false;
    const activo = a as ActivoMarca;
    sumaDataUrl += activo.dataUrl.length;
    sumaDeclarada += activo.tamanoBytes;
  }
  return sumaDeclarada <= TOPE_KIT_BYTES && sumaDataUrl <= MAX_DATAURL_KIT_CHARS;
}
