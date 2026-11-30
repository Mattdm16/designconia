/**
 * DesignConia — normalización, fusión y parseo del Macrocurrículo.
 *
 * Igual que lib/schema.ts para el Micro, este módulo es puro: no toca React,
 * red, `window` ni APIs de Node. Lo comparten el route handler y el cliente, y
 * por eso se puede testear aislado con el runner propio del proyecto.
 *
 * Regla de oro del nivel: lo que propone el modelo es **sugerencia**. Una
 * afirmación solo deja de serlo cuando el docente la confirma, y una fuente
 * solo existe si el docente la aportó. Este módulo no inventa ninguna de las dos.
 */

import { esIntencion, type Intencion } from "./prompt.ts";
import { SECCIONES_MACRO, type SeccionMacro } from "./promptMacro.ts";
import {
  fusionarListaAfirmaciones,
  idAfirmacion,
  normalizarOrigenCopiaDocumento
} from "./afirmaciones.ts";
import { parsearObjetoIA, SUGERENCIAS_MAX } from "./parseoIA.ts";
import { booleano, lista, texto, textoOpcional } from "./schema.ts";
import { claveSinTildes, esObjeto, normalizarUrlSegura, sufijoDeterminista, textoReal } from "./utilidades.ts";
import type {
  AfirmacionCurricular,
  EstadoMarco,
  FuenteCurricular,
  MarcoEducativoInstitucional,
  OrigenAfirmacion,
  TipoFuenteCurricular,
  Vigencia
} from "./proyecto.ts";

export { idAfirmacion };
export type { SeccionMacro };
export { SECCIONES_MACRO };

export const LIMITES_MACRO = {
  principios: 12,
  orientaciones: 12,
  fuentes: 8
} as const;

const ESTADOS_MARCO: readonly EstadoMarco[] = ["borrador", "vigente", "archivado"];
const TIPOS_FUENTE: readonly TipoFuenteCurricular[] = [
  "modelo_educativo",
  "lineamiento",
  "plan_institucional",
  "otro"
];

export const ETIQUETA_ESTADO_MARCO: Record<EstadoMarco, string> = {
  borrador: "Borrador",
  vigente: "Vigente",
  archivado: "Archivado"
};

export const ETIQUETA_ORIGEN: Record<OrigenAfirmacion, string> = {
  docente: "Del docente",
  documento: "De documento",
  sugerencia_IA: "Sugerencia de IA",
  derivado: "Derivada"
};

function normalizarVigencia(v: unknown): Vigencia | null {
  if (!esObjeto(v)) return null;
  const desde = typeof v.desde === "string" && v.desde.trim() ? v.desde.trim() : null;
  const hasta = typeof v.hasta === "string" && v.hasta.trim() ? v.hasta.trim() : null;
  if (!desde && !hasta) return null;
  return { desde, hasta };
}

function normalizarFuente(v: unknown): FuenteCurricular | null {
  const crudo = typeof v === "string" ? { titulo: v } : esObjeto(v) ? v : null;
  if (!crudo) return null;
  const titulo = texto(crudo.titulo ?? crudo.nombre, "");
  if (!textoReal(titulo)) return null;
  const tipoCrudo = crudo.tipo;
  const tipo: TipoFuenteCurricular = TIPOS_FUENTE.includes(tipoCrudo as TipoFuenteCurricular)
    ? (tipoCrudo as TipoFuenteCurricular)
    : "otro";
  const fuente: FuenteCurricular = {
    id: `fuente_${sufijoDeterminista(claveSinTildes(titulo))}`,
    titulo,
    tipo
  };
  const emisor = textoOpcional(crudo.emisor).trim();
  const url = normalizarUrlSegura(textoOpcional(crudo.url));
  const identificador = textoOpcional(crudo.identificador).trim();
  const fecha = textoOpcional(crudo.fechaPublicacion).trim();
  if (emisor) fuente.emisor = emisor;
  if (url) fuente.url = url;
  if (identificador) fuente.identificador = identificador;
  if (fecha) fuente.fechaPublicacion = fecha;
  if (typeof crudo.anio === "number" && Number.isInteger(crudo.anio) && crudo.anio >= 1900 && crudo.anio <= 2100) {
    fuente.anio = crudo.anio;
  }
  const nombreArchivo = textoOpcional(crudo.nombreArchivo).trim();
  if (nombreArchivo) fuente.nombreArchivo = nombreArchivo;
  const textoExtraido = textoOpcional(crudo.textoExtraido);
  if (textoExtraido) fuente.textoExtraido = textoExtraido;
  if (typeof crudo.paginas === "number" && Number.isInteger(crudo.paginas) && crudo.paginas > 0) {
    fuente.paginas = crudo.paginas;
  }
  return fuente;
}

/**
 * Normaliza la lista de fuentes del borrador. Las fuentes viven en el
 * proyecto, no dentro del marco: esta función devuelve la lista para que el
 * llamante la agregue a `proyecto.fuentesCurriculares` sin duplicar.
 */
export function normalizarFuentes(v: unknown): FuenteCurricular[] {
  if (!Array.isArray(v)) return [];
  const salida: FuenteCurricular[] = [];
  const vistos = new Set<string>();
  v.forEach((cruda) => {
    const fuente = normalizarFuente(cruda);
    if (!fuente || vistos.has(fuente.id)) return;
    vistos.add(fuente.id);
    salida.push(fuente);
  });
  return salida.slice(0, LIMITES_MACRO.fuentes);
}

/**
 * ¿El mensaje del docente pide explícitamente registrar una fuente?
 * Solo en ese caso la respuesta del asistente puede dar de alta fuentes en
 * el proyecto; una mención casual ("según el plan…") no autoriza a crearlas.
 */
export function pideRegistrarFuente(mensaje: string): boolean {
  const t = mensaje
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!/fuente/.test(t)) return false;
  return /agreg|añad|anad|registr|suma|incluy|incorpor|pon|crea|guarda|sube/.test(t);
}

/**
 * Incorpora fuentes al proyecto sin duplicar: dos entradas con el mismo id
 * (derivado del título) colapsan; las que ya existían se conservan intactas,
 * incluidos los campos que el docente editó a mano (url, emisor…).
 */
export function agregarFuentesProyecto(
  existentes: FuenteCurricular[],
  nuevas: FuenteCurricular[]
): FuenteCurricular[] {
  const salida = [...existentes];
  const vistos = new Set(existentes.map((f) => f.id));
  for (const f of nuevas) {
    if (!f || !f.id || vistos.has(f.id)) continue;
    if (!f.titulo || !f.titulo.trim()) continue;
    vistos.add(f.id);
    salida.push(f);
  }
  return salida;
}

/** Marco vacío listo para editarse, sin datos inventados. */
export function crearMarcoVacio(id: string): MarcoEducativoInstitucional {
  return {
    id,
    nombre: "",
    version: "",
    vigencia: null,
    estado: "borrador",
    principios: [],
    afirmaciones: [],
    finalizado: false,
    origenCopia: null
  };
}

/**
 * Valida de qué documento nació una copia. Cualquier otra forma se descarta:
 * el origen de copia es trazabilidad, nunca un dato inventado.
 */
export { normalizarOrigenCopiaDocumento as normalizarOrigenCopia } from "./afirmaciones.ts";

/**
 * Construye un marco válido a partir de lo que devolvió el modelo, conservando
 * lo confirmado por el docente y sin inventar fuentes.
 */
export function normalizarMarco(
  v: unknown,
  anterior: MarcoEducativoInstitucional | null = null,
  fuentesValidas?: Set<string>
): MarcoEducativoInstitucional {
  const o = esObjeto(v) ? v : {};

  const principiosCrudos = Array.isArray(o.principios) ? o.principios : [];
  const orientacionesCrudas = Array.isArray(o.orientaciones)
    ? o.orientaciones
    : Array.isArray(o.afirmaciones)
      ? o.afirmaciones
      : [];

  const estadoCrudo = o.estado;
  const estado: EstadoMarco = ESTADOS_MARCO.includes(estadoCrudo as EstadoMarco)
    ? (estadoCrudo as EstadoMarco)
    : anterior?.estado ?? "borrador";

  const nombre = texto(o.nombre ?? o.titulo, anterior?.nombre || "");
  const version = texto(o.version, anterior?.version || "");
  const emisorCrudo = textoOpcional(o.emisor).trim();
  const emisor = textoReal(emisorCrudo) ? emisorCrudo : anterior?.emisor || "";
  const id = textoOpcional(o.id).trim() || anterior?.id || `marco_${sufijoDeterminista(nombre || "sin-nombre")}`;

  return {
    id,
    nombre: textoReal(nombre) ? nombre : anterior?.nombre ?? "",
    ...(emisor ? { emisor } : {}),
    version: textoReal(version) ? version : anterior?.version ?? "",
    vigencia: normalizarVigencia(o.vigencia) ?? anterior?.vigencia ?? null,
    estado,
    principios: fusionarListaAfirmaciones(principiosCrudos, anterior?.principios ?? [], "principio", LIMITES_MACRO.principios, fuentesValidas),
    afirmaciones: fusionarListaAfirmaciones(
      orientacionesCrudas,
      anterior?.afirmaciones ?? [],
      "orientacion",
      LIMITES_MACRO.orientaciones,
      fuentesValidas
    ),
    finalizado: typeof o.finalizado === "boolean" ? o.finalizado : anterior?.finalizado ?? false,
    origenCopia: normalizarOrigenCopiaDocumento(o.origenCopia) ?? anterior?.origenCopia ?? null
  };
}

/** ¿Todavía no hay nada escrito en el marco? */
export function marcoVacio(m: MarcoEducativoInstitucional): boolean {
  return (
    !textoReal(m.nombre) &&
    m.principios.length === 0 &&
    m.afirmaciones.length === 0
  );
}

/* ------------------------------------------------------------------ */
/* Estado por sección y avisos                                          */
/* ------------------------------------------------------------------ */

/** ¿Esta parte del marco ya tiene lo suficiente para considerarse cerrada? */
export function seccionMacroCompleta(
  m: MarcoEducativoInstitucional,
  s: SeccionMacro,
  nFuentes = 0
): boolean {
  switch (s) {
    case "identidad":
      return textoReal(m.nombre) && textoReal(m.version) && Boolean(m.emisor && textoReal(m.emisor));
    case "principios":
      return m.principios.length > 0;
    case "orientaciones":
      return m.afirmaciones.length > 0;
    case "fuentes":
      // Las fuentes son opcionales: no bloquean el documento, pero el check
      // se enciende cuando hay al menos una registrada.
      return nFuentes > 0;
  }
}

export function seccionesMacroCompletas(m: MarcoEducativoInstitucional): number {
  return SECCIONES_MACRO.filter((s) => seccionMacroCompleta(m, s)).length;
}

export function resumenSeccionMacro(
  m: MarcoEducativoInstitucional,
  s: SeccionMacro,
  nFuentes = 0
): string {
  switch (s) {
    case "identidad": {
      const partes = [
        textoReal(m.version)
          ? /^v\.?\s*/i.test(m.version.trim())
            ? m.version.trim()
            : `v. ${m.version.trim()}`
          : null,
        m.emisor && textoReal(m.emisor) ? m.emisor : null,
        ETIQUETA_ESTADO_MARCO[m.estado]
      ].filter(Boolean);
      return textoReal(m.nombre) ? partes.join(" · ") || "Sin datos todavía" : "Sin nombre todavía";
    }
    case "principios": {
      const n = m.principios.length;
      const pend = m.principios.filter((a) => a.estado === "sin_confirmar").length;
      if (!n) return "Sin principios";
      return `${n} principio${n === 1 ? "" : "s"}${pend ? ` · ${pend} sin confirmar` : ""}`;
    }
    case "orientaciones": {
      const n = m.afirmaciones.length;
      const pend = m.afirmaciones.filter((a) => a.estado === "sin_confirmar").length;
      if (!n) return "Sin orientaciones";
      return `${n} ${n === 1 ? "orientación" : "orientaciones"}${pend ? ` · ${pend} sin confirmar` : ""}`;
    }
    case "fuentes": {
      if (nFuentes <= 0) return "Opcional · sin fuentes";
      return `${nFuentes} fuente${nFuentes === 1 ? "" : "s"} registrada${nFuentes === 1 ? "" : "s"}`;
    }
  }
}

/** Afirmaciones que el asistente propuso y el docente todavía no confirmó. */
export function afirmacionesSinConfirmar(m: MarcoEducativoInstitucional): number {
  return [...m.principios, ...m.afirmaciones].filter((a) => a.estado === "sin_confirmar").length;
}

/** Devuelve problemas legibles. Lista vacía = marco aceptable. */
export function validarMarco(m: MarcoEducativoInstitucional): string[] {
  const problemas: string[] = [];

  if (marcoVacio(m)) {
    problemas.push("El marco todavía no tiene contenido: no hay nada que mostrar.");
  }

  if (textoReal(m.nombre) === false && !marcoVacio(m)) {
    problemas.push("El marco no tiene nombre. Escribí el nombre del documento institucional.");
  }

  const sinConfirmar = afirmacionesSinConfirmar(m);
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

export type ResultadoParseoMacro =
  | {
      ok: true;
      borrador: false;
      mensaje: string;
      sugerencias: string[];
      intencion: Intencion;
      seccionActiva: SeccionMacro | null;
    }
  | {
      ok: true;
      borrador: true;
      mensaje: string;
      sugerencias: string[];
      intencion: Intencion;
      seccionActiva: SeccionMacro | null;
      marco: MarcoEducativoInstitucional;
      /** Fuentes del borrador: viven en el proyecto, no dentro del marco. */
      fuentes: FuenteCurricular[];
    }
  | { ok: false; motivo: string };

function esSeccionMacro(v: unknown): v is SeccionMacro {
  return typeof v === "string" && (SECCIONES_MACRO as readonly string[]).includes(v);
}

/**
 * Parsea la respuesta completa del asistente para el nivel Macro.
 *
 * `anterior` permite fusionar: lo que el docente ya confirmó sobrevive a un
 * turno que vuelve a proponer el mismo texto.
 */
export function parsearRespuestaMacro(
  crudo: string,
  anterior: MarcoEducativoInstitucional | null = null,
  meta?: { fin?: string | null; error?: string | null },
  fuentesDisponibles?: string[]
): ResultadoParseoMacro {
  const parseo = parsearObjetoIA(crudo, meta);
  if (!parseo.ok) return parseo;
  const datos = parseo.datos;

  const mensaje = textoOpcional(datos.mensaje).trim() || "Listo.";
  const sugerencias = lista(datos.sugerencias, SUGERENCIAS_MAX);
  const intencion = esIntencion(datos.intencion) ? datos.intencion : "entender";
  const seccionActiva = esSeccionMacro(datos.seccionActiva) ? datos.seccionActiva : null;

  const quiereGenerar = booleano(datos.generar, false);
  const borradorCrudo = esObjeto(datos.borrador) ? datos.borrador : null;

  if (!quiereGenerar || !borradorCrudo) {
    return { ok: true, borrador: false, mensaje, sugerencias, intencion, seccionActiva };
  }

  const fuentes = normalizarFuentes(borradorCrudo.fuentes);
  const fuentesValidas =
    fuentesDisponibles !== undefined
      ? new Set([...fuentesDisponibles, ...fuentes.map((f) => f.id)])
      : undefined;
  const marco = normalizarMarco(borradorCrudo, anterior, fuentesValidas);

  // Guardia: un marco vacío es peor que no tenerlo. Si el modelo dijo que
  // generaba pero no trajo sustancia, conservamos lo que había.
  if (marcoVacio(marco) && anterior === null) {
    return { ok: true, borrador: false, mensaje, sugerencias, intencion, seccionActiva };
  }

  return { ok: true, borrador: true, mensaje, sugerencias, intencion, seccionActiva, marco, fuentes };
}

/* ------------------------------------------------------------------ */
/* Fusión con el documento existente                                   */
/* ------------------------------------------------------------------ */

/**
 * Fusiona el marco entrante con el que ya existía sin destruir trabajo.
 * Un campo vacío del entrante no borra un valor real del anterior.
 */
export function fusionarMarco(
  anterior: MarcoEducativoInstitucional | null,
  entrante: MarcoEducativoInstitucional
): MarcoEducativoInstitucional {
  if (anterior === null) return entrante;

  return {
    ...entrante,
    id: anterior.id,
    nombre: textoReal(entrante.nombre) ? entrante.nombre : anterior.nombre,
    emisor: entrante.emisor?.trim() ? entrante.emisor : anterior.emisor,
    version: textoReal(entrante.version) ? entrante.version : anterior.version,
    vigencia: entrante.vigencia ?? anterior.vigencia,
    // El "borrador" del normalizador es el valor por defecto, no una decisión:
    // nunca degrada el estado que ya tenía el documento.
    estado: entrante.estado && entrante.estado !== "borrador" ? entrante.estado : anterior.estado,
    principios: entrante.principios.length > 0 ? entrante.principios : anterior.principios,
    afirmaciones: entrante.afirmaciones.length > 0 ? entrante.afirmaciones : anterior.afirmaciones
  };
}
