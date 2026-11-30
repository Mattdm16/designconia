/**
 * DesignConia — parseo del enrutador de inicio.
 *
 * Módulo puro: no toca React, red, `window` ni APIs de Node. Lo comparten el
 * route handler y el cliente, igual que lib/macro.ts y lib/meso.ts.
 */

import { DESTINOS_INICIO, type DestinoInicio } from "./promptInicio.ts";
import { SUGERENCIAS_MAX, aislarObjeto, lista, repararJSON, textoOpcional } from "./schema.ts";

/** Sugerencias neutras de apertura: invitan a hablar, no eligen nivel. */
export const SUGERENCIAS_APERTURA_NEUTRAS = [
  "Quiero diseñar algo nuevo en mi institución",
  "Tengo un PDF y quiero trabajarlo",
  "Ya tengo un documento y quiero retomarlo"
];

export type ResultadoInicio =
  | {
      ok: true;
      mensaje: string;
      destino: DestinoInicio;
      sugerencias: string[];
    }
  | { ok: false; motivo: string };

/**
 * Interpreta la respuesta del enrutador. Un destino desconocido o ausente se
 * trata como "aclarar": ante la duda se pregunta, nunca se cambia de nivel.
 */
export function parsearRespuestaInicio(
  crudo: string,
  meta?: { fin?: string | null; error?: string | null }
): ResultadoInicio {
  const fin = meta?.fin ?? null;

  if (!crudo || !crudo.trim()) {
    return {
      ok: false,
      motivo: meta?.error
        ? `El asistente reportó un error: ${meta.error}`
        : fin === "length"
          ? "El asistente agotó el presupuesto de tokens antes de responder. Reintenta."
          : "La IA devolvió una respuesta vacía. Vuelve a intentarlo."
    };
  }

  const aislado = aislarObjeto(crudo);
  let datos: unknown;
  try {
    datos = JSON.parse(aislado);
  } catch {
    const arreglado = repararJSON(aislado);
    if (arreglado === null) {
      return {
        ok: false,
        motivo:
          `La respuesta llegó incompleta o con JSON inválido${fin ? ` (finish_reason: ${fin})` : ""}. ` +
          "Reintenta; si se repite, reformula la petición."
      };
    }
    try {
      datos = JSON.parse(arreglado);
    } catch {
      return { ok: false, motivo: "La IA devolvió un JSON que no se pudo interpretar. Reintenta." };
    }
  }

  if (typeof datos !== "object" || datos === null || Array.isArray(datos)) {
    return { ok: false, motivo: "La IA devolvió un JSON que no es un objeto." };
  }

  const o = datos as Record<string, unknown>;
  const mensaje = textoOpcional(o.mensaje).trim() || "Listo.";
  const sugerencias = lista(o.sugerencias, SUGERENCIAS_MAX);
  const destino = (DESTINOS_INICIO as readonly string[]).includes(o.destino as string)
    ? (o.destino as DestinoInicio)
    : "aclarar";

  return { ok: true, mensaje, destino, sugerencias };
}

/**
 * Heurística local para turnos dentro de un nivel: ¿pide cambiar de nivel?
 * Solo dispara el enrutador cuando hay verbo de cambio + mención de otro
 * nivel; en el caso común no se gasta una llamada extra.
 */
const VERBO_CAMBIO = /(cambi|pas|empez|nuev|otro|mejor|retom|sigamos? con|volv)/i;
const NOMBRE_NIVEL: { re: RegExp; nivel: "macro" | "meso" | "micro" }[] = [
  { re: /\bmarco\b|\bmacro(?:curr[ií]culo)?\b|\bmodelo educativo\b|\blineamientos?\b/i, nivel: "macro" },
  { re: /\bprograma\b|\bcarrera\b|\bplan de estudios\b|\bmeso(?:curr[ií]culo)?\b/i, nivel: "meso" },
  { re: /\basignatura\b|\bmateria\b|\bcurso\b|\bsyllabus\b|\bmicro(?:curr[ií]culo)?\b/i, nivel: "micro" }
];

export function nivelPedidoEnTexto(texto: string): "macro" | "meso" | "micro" | null {
  let mejorNivel: "macro" | "meso" | "micro" | null = null;
  let mejorIndice = Number.POSITIVE_INFINITY;
  for (const { re, nivel } of NOMBRE_NIVEL) {
    const coincidencia = re.exec(texto);
    if (coincidencia && coincidencia.index < mejorIndice) {
      mejorIndice = coincidencia.index;
      mejorNivel = nivel;
    }
  }
  return mejorNivel;
}

export function mencionaOtroNivel(
  texto: string,
  actual: "macro" | "meso" | "micro"
): "macro" | "meso" | "micro" | null {
  if (!VERBO_CAMBIO.test(texto)) return null;
  const nivel = nivelPedidoEnTexto(texto);
  return nivel && nivel !== actual ? nivel : null;
}

const SUSTANTIVO_DOC = "(?:documento|doc|marco|programa|carrera|asignatura|materia|curso|micro(?:curr[ií]culo)?|meso(?:curr[ií]culo)?|macro(?:curr[ií]culo)?|ficha|borrador)";
const VERBO_CREAR_DOC =
  "(?:otro|otra|nuevo|nueva|empez|crear|crea|cree|empecemos|arrancar|hacer|hagas|haga|hagamos|haz|hazme|genera|genere|generar|arma|arme|armar|elabora|elabore|elaborar|redacta|redacte|redactar)";
const PIDE_NUEVO = new RegExp(
  `(?:(?:otro|otra|nuevo|nueva|empez|crear|crea|empecemos|arrancar|hacer)\\w*\\b.{0,40}\\b${SUSTANTIVO_DOC}\\b|\\b${SUSTANTIVO_DOC}\\b.{0,20}\\b(?:nuevo|nueva|otro|otra|desde cero)\\b|\\b${VERBO_CREAR_DOC}\\w*\\b.{0,35}\\b${SUSTANTIVO_DOC}\\b.{0,25}\\bde\\s+(?:esta\\s+materia|esta\\s+asignatura|este\\s+curso|este\\s+programa|este\\s+marco|este\\s+pdf|este\\s+documento|este\\s+syllabus)\\b)`,
  "i"
);

/**
 * ¿Pide empezar otro documento (del nivel que sea)? Se usa junto al
 * enrutador: si el destino coincide con el nivel actual, se abre el lienzo
 * para un documento nuevo en vez de cambiar de nivel.
 */
export function pideNuevoDocumento(texto: string): boolean {
  return PIDE_NUEVO.test(texto);
}

const STOPWORDS_TITULO = new Set(["para", "sobre", "desde", "hacia", "entre", "curso", "asignatura", "materia", "programa", "marco"]);

function normalizarSimple(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Detecta si hay un documento abierto con nombre real y un PDF adjunto cuyo
 * título/contenido no coincide ni con ese documento ni con la petición actual.
 */
export function documentoPdfDifiereDelActual(
  tituloActual: string,
  fuentesPdf: { titulo: string; extractos: string[] }[],
  mensaje: string
): boolean {
  const limpio = tituloActual.trim();
  if (!limpio || limpio === "[por definir]" || fuentesPdf.length === 0) return false;
  const palabrasTitulo = normalizarSimple(limpio)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !STOPWORDS_TITULO.has(w));
  if (palabrasTitulo.length === 0) return false;

  const normMensaje = normalizarSimple(mensaje);
  if (palabrasTitulo.some((w) => normMensaje.includes(w))) return false;

  const textoPdf = normalizarSimple(
    fuentesPdf.map((f) => `${f.titulo} ${f.extractos.slice(0, 2).join(" ")}`).join(" ")
  );
  return !palabrasTitulo.some((w) => textoPdf.includes(w));
}
