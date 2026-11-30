/**
 * DesignConia — primitivas compartidas de afirmaciones curriculares y trazabilidad.
 * Reutilizadas por Macro (`lib/macro.ts`) y Meso (`lib/meso.ts`).
 */

import type {
  AfirmacionCurricular,
  CitaFuenteCurricular,
  EstadoAfirmacion,
  OrigenAfirmacion,
  OrigenCopiaDocumento
} from "./proyecto.ts";
import { claveSinTildes, esObjeto, sufijoDeterminista, textoReal } from "./utilidades.ts";

export const ORIGENES_AFIRMACION: readonly OrigenAfirmacion[] = [
  "docente",
  "documento",
  "sugerencia_IA",
  "derivado"
];

export const ESTADOS_AFIRMACION: readonly EstadoAfirmacion[] = [
  "sin_confirmar",
  "confirmado_por_docente",
  "contrastado_con_fuente"
];

function textoCampo(v: unknown, respaldo = ""): string {
  if (typeof v === "string") {
    const t = v.trim();
    if (t && t !== "null" && t !== "undefined") return t;
  }
  return respaldo;
}

/** Identificador estable derivado del propio texto de la afirmación. */
export function idAfirmacion(prefijo: string, textoAfirmacion: string): string {
  return `${prefijo}_${sufijoDeterminista(claveSinTildes(textoAfirmacion))}`;
}

/**
 * Normaliza citas a fuentes curriculares: conserva solo las que tienen algún
 * localizador (localizador, sección o página).
 */
export function normalizarCitas(v: unknown): CitaFuenteCurricular[] {
  if (!Array.isArray(v)) return [];
  const salida: CitaFuenteCurricular[] = [];
  for (const cruda of v) {
    if (!esObjeto(cruda)) continue;
    const fuenteId = textoCampo(cruda.fuenteId);
    if (!fuenteId) continue;
    const cita: CitaFuenteCurricular = { fuenteId };
    const localizador = textoCampo(cruda.localizador);
    const seccion = textoCampo(cruda.seccion);
    const pagina = cruda.pagina;
    if (localizador) cita.localizador = localizador;
    if (seccion) cita.seccion = seccion;
    if (typeof pagina === "number" && Number.isFinite(pagina)) cita.pagina = pagina;
    else if (typeof pagina === "string" && pagina.trim()) cita.pagina = pagina.trim();
    if (!cita.localizador && !cita.seccion && cita.pagina === undefined) continue;
    salida.push(cita);
  }
  return salida;
}

/**
 * Normaliza una afirmación curricular preservando confirmaciones previas y
 * degradando a sugerencia lo que se declare respaldado sin cita válida.
 */
export function normalizarAfirmacionCurricular(
  v: unknown,
  prefijo: string,
  anterior: AfirmacionCurricular | null,
  fuentesValidas?: Set<string>
): AfirmacionCurricular | null {
  const crudo = typeof v === "string" ? { texto: v } : esObjeto(v) ? v : null;
  if (!crudo) return null;

  const contenido = textoCampo(crudo.texto ?? crudo.afirmacion ?? crudo.descripcion ?? crudo.nombre, "");
  if (!textoReal(contenido)) return null;

  const filtrarCitas = (listaCitas: CitaFuenteCurricular[]) =>
    fuentesValidas ? listaCitas.filter((c) => fuentesValidas.has(c.fuenteId)) : listaCitas;

  const citas = filtrarCitas(normalizarCitas(crudo.citas));
  const citasPrevias = filtrarCitas(anterior?.citas ?? []);
  const citasFinales = citas.length > 0 ? citas : citasPrevias;

  let origen: OrigenAfirmacion = ORIGENES_AFIRMACION.includes(crudo.origen as OrigenAfirmacion)
    ? (crudo.origen as OrigenAfirmacion)
    : "sugerencia_IA";
  let estado: EstadoAfirmacion = ESTADOS_AFIRMACION.includes(crudo.estado as EstadoAfirmacion)
    ? (crudo.estado as EstadoAfirmacion)
    : "sin_confirmar";

  if (anterior && anterior.estado === "confirmado_por_docente") {
    estado = "confirmado_por_docente";
    origen = anterior.origen === "documento" ? anterior.origen : "docente";
  }

  const exigeRespaldo = origen === "documento" || estado === "contrastado_con_fuente";
  if (exigeRespaldo && citasFinales.length === 0) {
    origen = "sugerencia_IA";
    estado = "sin_confirmar";
  }

  return {
    id: anterior?.id ?? idAfirmacion(prefijo, contenido),
    texto: contenido,
    origen,
    estado,
    citas: citasFinales
  };
}

/** Fusiona listas de afirmaciones deduplicando por clave normalizada sin tildes. */
export function fusionarListaAfirmaciones(
  crudas: unknown[],
  anteriores: AfirmacionCurricular[],
  prefijo: string,
  max: number,
  fuentesValidas?: Set<string>
): AfirmacionCurricular[] {
  const salida: AfirmacionCurricular[] = [];
  const vistos = new Set<string>();

  for (const cruda of crudas) {
    const crudo = typeof cruda === "string" ? { texto: cruda } : esObjeto(cruda) ? cruda : null;
    if (!crudo) continue;
    const contenido = textoCampo(crudo.texto ?? crudo.afirmacion ?? crudo.descripcion ?? crudo.nombre, "");
    if (!textoReal(contenido)) continue;
    const clave = claveSinTildes(contenido);
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const previa = anteriores.find((a) => claveSinTildes(a.texto) === clave) ?? null;
    const normalizada = normalizarAfirmacionCurricular(crudo, prefijo, previa, fuentesValidas);
    if (normalizada) salida.push(normalizada);
    if (salida.length >= max) break;
  }

  return salida;
}

/** Valida de qué documento nació una copia; descarta cualquier dato incompleto. */
export function normalizarOrigenCopiaDocumento(v: unknown): OrigenCopiaDocumento | null {
  if (!esObjeto(v)) return null;
  const nivel = v.nivel;
  if (nivel !== "macro" && nivel !== "meso" && nivel !== "micro") return null;
  if (typeof v.id !== "string" || !v.id.trim()) return null;
  if (typeof v.nombre !== "string" || !v.nombre.trim()) return null;
  return { nivel, id: v.id.trim(), nombre: v.nombre.trim().slice(0, 160) };
}
