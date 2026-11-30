/**
 * DesignConia — contrato público del microcurrículo universitario.
 * Reexporta tipos, análisis y normalización desde `lib/micro/*` manteniendo la
 * API pública intacta para rutas API, UI y tests.
 */

import { esIntencion, type Intencion } from "./prompt.ts";
import { aislarObjeto, extraerMensajeParcial, parsearObjetoIA, repararJSON, SUGERENCIAS_MAX } from "./parseoIA.ts";
import { SECCIONES, type Microcurriculo, type SeccionId } from "./micro/tipos.ts";
import { microcurriculoVacio } from "./micro/analizar.ts";
import { booleano, lista, normalizarMicrocurriculo } from "./micro/normalizar.ts";
import { esObjeto } from "./utilidades.ts";

export * from "./micro/tipos.ts";
export * from "./micro/analizar.ts";
export * from "./micro/normalizar.ts";
export * from "./micro/prerrequisitos.ts";
export { aislarObjeto, extraerMensajeParcial, repararJSON, SUGERENCIAS_MAX };
export type { Intencion };

export type ResultadoParseo =
  | {
      ok: true;
      borrador: false;
      mensaje: string;
      sugerencias: string[];
      intencion: Intencion;
      seccionActiva: SeccionId | null;
    }
  | {
      ok: true;
      borrador: true;
      mensaje: string;
      sugerencias: string[];
      intencion: Intencion;
      seccionActiva: SeccionId | null;
      microcurriculo: Microcurriculo;
    }
  | { ok: false; motivo: string };

/** Parsea la respuesta JSON completa del asistente para el nivel Micro. */
export function parsearRespuesta(
  crudo: string,
  meta?: { fin?: string | null; tokens?: number | null; error?: string | null }
): ResultadoParseo {
  const fin = meta?.fin ?? null;
  if (crudo && crudo.trim()) {
    const aislado = aislarObjeto(crudo);
    try {
      JSON.parse(aislado);
    } catch {
      if (repararJSON(aislado) === null && fin === "length") {
        return {
          ok: false,
          motivo:
            "La respuesta se cortó porque se agotó el presupuesto de tokens (finish_reason: length). " +
            "Pide una unidad por vez, o reduce el número de unidades y referencias."
        };
      }
    }
  }

  const parseo = parsearObjetoIA(crudo, meta);
  if (!parseo.ok) return parseo;
  const datos = parseo.datos;

  const mensajeBruto = typeof datos.mensaje === "string" ? datos.mensaje : "";
  const mensaje = mensajeBruto.trim() || "Listo.";
  const sugerencias = lista(datos.sugerencias, SUGERENCIAS_MAX);
  const intencion = esIntencion(datos.intencion) ? datos.intencion : "entender";
  const seccionActiva =
    typeof datos.seccionActiva === "string" && (SECCIONES as readonly string[]).includes(datos.seccionActiva)
      ? (datos.seccionActiva as SeccionId)
      : null;

  const quiereGenerar = booleano(datos.generar, false);
  const tieneBorrador = esObjeto(datos.borrador);
  if (!quiereGenerar || !tieneBorrador) {
    return { ok: true, borrador: false, mensaje, sugerencias, intencion, seccionActiva };
  }

  const microcurriculo = normalizarMicrocurriculo(datos.borrador);
  if (microcurriculoVacio(microcurriculo)) {
    return { ok: true, borrador: false, mensaje, sugerencias, intencion, seccionActiva };
  }

  return { ok: true, borrador: true, mensaje, sugerencias, intencion, seccionActiva, microcurriculo };
}
