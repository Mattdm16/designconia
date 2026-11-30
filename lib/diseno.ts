/**
 * DesignConia — compatibilidad V3 para `proyecto.disenos` y puente de marca.
 *
 * Los símbolos activos de marca viven en `lib/marca.ts`; este módulo conserva
 * el contrato `DisenoDocumento` y `esDisenoDocumento` para validar proyectos
 * V3 existentes sin arrastrar el editor de bloques retirado.
 */

import { esObjeto } from "./utilidades.ts";
export {
  brandKitPorDefecto,
  decodificarSvgDataUrl,
  esBrandKit,
  esSvgSeguro,
  MIMES_IMAGEN,
  tamanoActivosKit,
  TOPE_ACTIVO_BYTES,
  TOPE_KIT_BYTES,
  validarActivo,
  type ActivoMarca,
  type BrandKit,
  type FuenteDiseno,
  type NivelDiseno,
  type TipoActivo
} from "./marca.ts";

export type TamanoPagina = "carta" | "a4";
export type OrientacionPagina = "vertical" | "horizontal";
export type AlineacionTexto = "izquierda" | "centrado" | "derecha";
export type MargenesMm = { arriba: number; abajo: number; izq: number; der: number };
export type ZonaBloque = "portada" | "encabezado" | "cuerpo" | "pie";

export type TipoBloque =
  | "titulo"
  | "subtitulo"
  | "parrafo"
  | "lista"
  | "cita"
  | "tabla"
  | "imagen"
  | "regla"
  | "espacio"
  | "salto"
  | "firma";

export type EstiloBloque = {
  fuente?: "serif" | "sans" | "mono";
  tamanoPt?: number;
  negrita?: boolean;
  cursiva?: boolean;
  color?: string;
  alineacion?: AlineacionTexto;
  espacioAntesPt?: number;
  espacioDespuesPt?: number;
  interlineado?: number;
};

export type PaginaDiseno = {
  tamano: TamanoPagina;
  orientacion: OrientacionPagina;
  margenesMm: MargenesMm;
  encabezadoTexto: string;
  pieTexto: string;
  mostrarNumeroPagina: boolean;
};

export type BloqueDiseno = {
  id: string;
  tipo: TipoBloque;
  zona: ZonaBloque;
  refContenido?: string | null;
  texto?: string;
  usarTextoLocal?: boolean;
  estilo?: EstiloBloque;
  activoId?: string | null;
  visible: boolean;
};

export type DisenoDocumento = {
  id: string;
  nivel: "macro" | "meso" | "micro";
  documentoId: string;
  nombre: string;
  plantillaId: string;
  pagina: PaginaDiseno;
  encabezadoTexto: string;
  pieTexto: string;
  mostrarNumeroPagina: boolean;
  bloques: BloqueDiseno[];
  actualizadoEn: string;
};

function esHex(v: unknown): boolean {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}

function esEstilo(v: unknown): v is EstiloBloque {
  if (!esObjeto(v)) return false;
  if (v.fuente !== undefined && v.fuente !== "serif" && v.fuente !== "sans" && v.fuente !== "mono") return false;
  if (v.alineacion !== undefined && !["izquierda", "centrado", "derecha"].includes(v.alineacion as string)) return false;
  if (v.color !== undefined && !esHex(v.color)) return false;
  for (const k of ["tamanoPt", "espacioAntesPt", "espacioDespuesPt", "interlineado"] as const) {
    if (v[k] !== undefined && (typeof v[k] !== "number" || !Number.isFinite(v[k]))) return false;
  }
  return true;
}

const TIPOS_BLOQUE: readonly string[] = [
  "titulo", "subtitulo", "parrafo", "lista", "cita", "tabla", "imagen",
  "regla", "espacio", "salto", "firma"
];
const ZONAS: readonly string[] = ["portada", "encabezado", "cuerpo", "pie"];

function esBloque(v: unknown): v is BloqueDiseno {
  if (!esObjeto(v)) return false;
  return (
    typeof v.id === "string" &&
    Boolean(v.id.trim()) &&
    TIPOS_BLOQUE.includes(v.tipo as string) &&
    ZONAS.includes(v.zona as string) &&
    (v.refContenido === undefined || v.refContenido === null || typeof v.refContenido === "string") &&
    (v.texto === undefined || typeof v.texto === "string") &&
    (v.usarTextoLocal === undefined || typeof v.usarTextoLocal === "boolean") &&
    (v.estilo === undefined || esEstilo(v.estilo)) &&
    (v.activoId === undefined || v.activoId === null || typeof v.activoId === "string") &&
    typeof v.visible === "boolean"
  );
}

/** Valida diseños heredados almacenados en `proyecto.disenos` (V3). */
export function esDisenoDocumento(v: unknown): v is DisenoDocumento {
  if (!esObjeto(v)) return false;
  return (
    typeof v.id === "string" &&
    (v.nivel === "macro" || v.nivel === "meso" || v.nivel === "micro") &&
    typeof v.documentoId === "string" &&
    typeof v.nombre === "string" &&
    typeof v.plantillaId === "string" &&
    Array.isArray(v.bloques) &&
    (v.bloques as unknown[]).every(esBloque)
  );
}
