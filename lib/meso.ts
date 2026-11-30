/**
 * DesignConia — normalización, fusión y parseo del Mesocurrículo.
 *
 * Igual que lib/macro.ts para el Marco, este módulo es puro: no toca React,
 * red, `window` ni APIs de Node. El vínculo con el marco vive en el proyecto,
 * no dentro del programa: el parseo lo devuelve por separado para que el
 * llamante lo aplique sin inventar relaciones.
 */

import { esIntencion, type Intencion } from "./prompt.ts";
import { SECCIONES_MESO, type SeccionMeso } from "./promptMeso.ts";
import { fusionarListaAfirmaciones, normalizarOrigenCopiaDocumento } from "./afirmaciones.ts";
import { parsearObjetoIA, SUGERENCIAS_MAX } from "./parseoIA.ts";
import { booleano, lista, texto, textoOpcional } from "./schema.ts";
import { esObjeto, textoReal } from "./utilidades.ts";
import type {
  EstadoPrograma,
  ProgramaAcademico
} from "./proyecto.ts";

export type { SeccionMeso };
export { SECCIONES_MESO };

export const LIMITES_MESO = {
  ingreso: 8,
  egreso: 8,
  resultados: 12
} as const;

const ESTADOS_PROGRAMA: readonly EstadoPrograma[] = ["borrador", "pendiente_legado", "vigente", "archivado"];

export const ETIQUETA_ESTADO_PROGRAMA: Record<EstadoPrograma, string> = {
  borrador: "Borrador",
  pendiente_legado: "Pendiente de revisión",
  vigente: "Vigente",
  archivado: "Archivado"
};

/** Programa vacío listo para editarse, sin datos inventados. */
export function crearProgramaVacio(id: string): ProgramaAcademico {
  return {
    id,
    nombre: "",
    estado: "borrador",
    perfilIngreso: [],
    perfilEgreso: [],
    resultadosPrograma: [],
    finalizado: false,
    origenCopia: null
  };
}

/**
 * Construye un programa válido a partir de lo que devolvió el modelo,
 * conservando lo confirmado por el docente.
 */
export function normalizarPrograma(v: unknown, anterior: ProgramaAcademico | null = null): ProgramaAcademico {
  const o = esObjeto(v) ? v : {};

  const ingresoCrudo = Array.isArray(o.perfilIngreso) ? o.perfilIngreso : [];
  const egresoCrudo = Array.isArray(o.perfilEgreso) ? o.perfilEgreso : [];
  const resultadosCrudos = Array.isArray(o.resultadosPrograma)
    ? o.resultadosPrograma
    : Array.isArray(o.resultados)
      ? o.resultados
      : [];

  const estadoCrudo = o.estado;
  const estado: EstadoPrograma = ESTADOS_PROGRAMA.includes(estadoCrudo as EstadoPrograma)
    ? (estadoCrudo as EstadoPrograma)
    : anterior?.estado ?? "borrador";

  const nombre = texto(o.nombre ?? o.titulo, anterior?.nombre || "");
  const codigoCrudo = textoOpcional(o.codigo).trim();
  const codigo = textoReal(codigoCrudo) ? codigoCrudo : anterior?.codigo || "";
  const id = textoOpcional(o.id).trim() || anterior?.id || "";

  return {
    id,
    nombre: textoReal(nombre) ? nombre : anterior?.nombre ?? "",
    ...(codigo ? { codigo } : {}),
    estado,
    perfilIngreso: fusionarListaAfirmaciones(ingresoCrudo, anterior?.perfilIngreso ?? [], "ingreso", LIMITES_MESO.ingreso),
    perfilEgreso: fusionarListaAfirmaciones(egresoCrudo, anterior?.perfilEgreso ?? [], "egreso", LIMITES_MESO.egreso),
    resultadosPrograma: fusionarListaAfirmaciones(
      resultadosCrudos,
      anterior?.resultadosPrograma ?? [],
      "resultado",
      LIMITES_MESO.resultados
    ),
    finalizado: typeof o.finalizado === "boolean" ? o.finalizado : anterior?.finalizado ?? false,
    origenCopia: normalizarOrigenCopiaDocumento(o.origenCopia) ?? anterior?.origenCopia ?? null
  };
}

/** ¿Todavía no hay nada escrito en el programa? */
export function programaVacio(p: ProgramaAcademico): boolean {
  return (
    !textoReal(p.nombre) &&
    p.perfilIngreso.length === 0 &&
    p.perfilEgreso.length === 0 &&
    p.resultadosPrograma.length === 0
  );
}

/* ------------------------------------------------------------------ */
/* Estado por sección y avisos                                          */
/* ------------------------------------------------------------------ */

/** ¿Esta parte del programa ya tiene lo suficiente para considerarse cerrada? */
export function seccionMesoCompleta(p: ProgramaAcademico, s: SeccionMeso): boolean {
  switch (s) {
    case "identidad":
      return textoReal(p.nombre) && Boolean(p.codigo && textoReal(p.codigo));
    case "perfiles":
      return p.perfilIngreso.length > 0 && p.perfilEgreso.length > 0;
    case "resultados":
      return p.resultadosPrograma.length > 0;
    case "vinculo":
      return false; // El vínculo se revisa aparte: nunca cierra el documento.
  }
}

export function seccionesMesoCompletas(p: ProgramaAcademico): number {
  return SECCIONES_MESO.filter((s) => seccionMesoCompleta(p, s)).length;
}

export function resumenSeccionMeso(p: ProgramaAcademico, s: SeccionMeso): string {
  switch (s) {
    case "identidad": {
      if (!textoReal(p.nombre)) return "Sin nombre todavía";
      const partes = [
        p.codigo && textoReal(p.codigo) ? p.codigo : null,
        p.estado === "borrador" ? null : ETIQUETA_ESTADO_PROGRAMA[p.estado]
      ].filter(Boolean);
      return partes.length ? partes.join(" · ") : "Sin datos todavía";
    }
    case "perfiles":
      return `${p.perfilIngreso.length} ingreso · ${p.perfilEgreso.length} egreso`;
    case "resultados": {
      const n = p.resultadosPrograma.length;
      const pend = p.resultadosPrograma.filter((a) => a.estado === "sin_confirmar").length;
      if (!n) return "Sin resultados";
      return `${n} resultado${n === 1 ? "" : "s"}${pend ? ` · ${pend} sin confirmar` : ""}`;
    }
    case "vinculo":
      return "Se revisa con el marco";
  }
}

/** Afirmaciones que el asistente propuso y el docente todavía no confirmó. */
export function afirmacionesSinConfirmarMeso(p: ProgramaAcademico): number {
  return [...p.perfilIngreso, ...p.perfilEgreso, ...p.resultadosPrograma].filter(
    (a) => a.estado === "sin_confirmar"
  ).length;
}

/** Devuelve problemas legibles. Lista vacía = programa aceptable. */
export function validarPrograma(p: ProgramaAcademico): string[] {
  const problemas: string[] = [];

  if (programaVacio(p)) {
    problemas.push("El programa todavía no tiene contenido: no hay nada que mostrar.");
  }

  if (textoReal(p.nombre) === false && !programaVacio(p)) {
    problemas.push("El programa no tiene nombre. Escribí el nombre del programa académico.");
  }

  const sinConfirmar = afirmacionesSinConfirmarMeso(p);
  if (sinConfirmar > 0) {
    problemas.push(
      `${sinConfirmar} afirmación${sinConfirmar === 1 ? "" : "es"} son sugerencias del asistente y todavía no están confirmadas.`
    );
  }

  return problemas.slice(0, 3);
}

/* ------------------------------------------------------------------ */
/* Parseo de la respuesta                                              */
/* ------------------------------------------------------------------ */

export type ResultadoParseoMeso =
  | {
      ok: true;
      borrador: false;
      mensaje: string;
      sugerencias: string[];
      intencion: Intencion;
      seccionActiva: SeccionMeso | null;
    }
  | {
      ok: true;
      borrador: true;
      mensaje: string;
      sugerencias: string[];
      intencion: Intencion;
      seccionActiva: SeccionMeso | null;
      programa: ProgramaAcademico;
      /** Id del marco que orienta al programa, solo si el docente lo indicó. */
      marcoPrincipalId: string | null;
    }
  | { ok: false; motivo: string };

function esSeccionMeso(v: unknown): v is SeccionMeso {
  return typeof v === "string" && (SECCIONES_MESO as readonly string[]).includes(v);
}

/**
 * Parsea la respuesta completa del asistente para el nivel Meso.
 *
 * `marcosDisponibles` son los ids de marco del proyecto: un vínculo solo se
 * acepta si apunta a uno existente. Todo lo demás se descarta a null.
 */
export function parsearRespuestaMeso(
  crudo: string,
  anterior: ProgramaAcademico | null = null,
  marcosDisponibles: string[] = [],
  meta?: { fin?: string | null; error?: string | null }
): ResultadoParseoMeso {
  const parseo = parsearObjetoIA(crudo, meta);
  if (!parseo.ok) return parseo;
  const datos = parseo.datos;

  const mensaje = textoOpcional(datos.mensaje).trim() || "Listo.";
  const sugerencias = lista(datos.sugerencias, SUGERENCIAS_MAX);
  const intencion = esIntencion(datos.intencion) ? datos.intencion : "entender";
  const seccionActiva = esSeccionMeso(datos.seccionActiva) ? datos.seccionActiva : null;

  const quiereGenerar = booleano(datos.generar, false);
  const borradorCrudo = esObjeto(datos.borrador) ? datos.borrador : null;

  if (!quiereGenerar || !borradorCrudo) {
    return { ok: true, borrador: false, mensaje, sugerencias, intencion, seccionActiva };
  }

  const programa = normalizarPrograma(borradorCrudo, anterior);
  const marcoPedido = typeof borradorCrudo.marcoPrincipalId === "string" ? borradorCrudo.marcoPrincipalId.trim() : "";
  const marcoPrincipalId = marcoPedido && marcosDisponibles.includes(marcoPedido) ? marcoPedido : null;

  if (programaVacio(programa) && anterior === null) {
    return { ok: true, borrador: false, mensaje, sugerencias, intencion, seccionActiva };
  }

  return { ok: true, borrador: true, mensaje, sugerencias, intencion, seccionActiva, programa, marcoPrincipalId };
}

/* ------------------------------------------------------------------ */
/* Fusión con el documento existente                                   */
/* ------------------------------------------------------------------ */

/**
 * Fusiona el programa entrante con el que ya existía sin destruir trabajo.
 * Un campo vacío del entrante no borra un valor real del anterior.
 */
export function fusionarPrograma(
  anterior: ProgramaAcademico | null,
  entrante: ProgramaAcademico
): ProgramaAcademico {
  if (anterior === null) return entrante;

  return {
    ...entrante,
    id: anterior.id,
    nombre: textoReal(entrante.nombre) ? entrante.nombre : anterior.nombre,
    codigo: entrante.codigo?.trim() ? entrante.codigo : anterior.codigo,
    // El "borrador" del normalizador es el valor por defecto, no una decisión:
    // nunca degrada el estado que ya tenía el documento.
    estado: entrante.estado && entrante.estado !== "borrador" ? entrante.estado : anterior.estado,
    perfilIngreso: entrante.perfilIngreso.length > 0 ? entrante.perfilIngreso : anterior.perfilIngreso,
    perfilEgreso: entrante.perfilEgreso.length > 0 ? entrante.perfilEgreso : anterior.perfilEgreso,
    resultadosPrograma:
      entrante.resultadosPrograma.length > 0 ? entrante.resultadosPrograma : anterior.resultadosPrograma
  };
}
