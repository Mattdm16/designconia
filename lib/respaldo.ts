/**
 * DesignConia — respaldo JSON descargable, restaurable e importación selectiva.
 */

import { idLibreDesdeConjunto, idsDelProyecto, esEstadoGuardadoV3, type Asignatura, type CitaFuenteCurricular, type EstadoGuardadoV3, type FuenteCurricular, type MarcoEducativoInstitucional, type ProgramaAcademico } from "./proyecto.ts";
import { folioNuevo, POR_DEFINIR } from "./schema.ts";
import { clonarJson, esObjeto, fnv1a32, longitudBytesUtf8 } from "./utilidades.ts";

export const MAX_RESPALDO_BYTES = 15 * 1024 * 1024; // 15 MB

export type ResultadoRespaldo =
  | { ok: true; estado: EstadoGuardadoV3 }
  | { ok: false; motivo: string };

export type ResultadoFusionRespaldo =
  | { ok: true; estado: EstadoGuardadoV3; nuevoId: string; nombreDoc: string }
  | { ok: false; motivo: string };

/** Serializa el estado para descargar, omitiendo borradores vacíos sin documento. */
export function serializarRespaldo(estado: EstadoGuardadoV3): string {
  const limpio = clonarJson(estado);
  for (const [clave, conv] of Object.entries(limpio.conversaciones)) {
    if (
      conv.modulo !== "inicio" &&
      conv.documentoId === null &&
      conv.mensajes.length === 0 &&
      !conv.crudo
    ) {
      delete limpio.conversaciones[clave];
    }
  }
  return JSON.stringify({ respaldoDesignConia: 1, version: 3, guardado: limpio }, null, 2);
}

/** Valida un texto de respaldo y devuelve el estado, o el motivo del rechazo. */
export function parsearRespaldo(texto: string): ResultadoRespaldo {
  if (longitudBytesUtf8(texto) > MAX_RESPALDO_BYTES) {
    return { ok: false, motivo: "El archivo de respaldo supera los 15 MB permitidos." };
  }
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: "El archivo no es un JSON válido." };
  }
  if (!esObjeto(datos)) {
    return { ok: false, motivo: "El archivo no trae un respaldo válido." };
  }
  // Acepta el respaldo con o sin envoltorio, por compatibilidad.
  const candidato = esEstadoGuardadoV3(datos.guardado)
    ? datos.guardado
    : esEstadoGuardadoV3(datos)
      ? datos
      : null;
  if (!candidato) {
    return {
      ok: false,
      motivo: "El archivo no contiene un proyecto DesignConia válido (V3)."
    };
  }
  return { ok: true, estado: candidato };
}

/**
 * Importa un único documento (Marco, Programa o Asignatura) desde otro respaldo V3
 * sin sobrescribir el proyecto actual, remapeando IDs y trayendo fuentes citadas faltantes.
 */
export function fusionarDocumentoDesdeRespaldo(
  actual: EstadoGuardadoV3,
  origen: EstadoGuardadoV3,
  seleccion: { nivel: "macro" | "meso" | "micro"; id: string }
): ResultadoFusionRespaldo {
  const destino = clonarJson(actual);
  const ocupados = new Set<string>(idsDelProyecto(destino.proyecto));
  const nuevasFuentes = new Map<string, FuenteCurricular>();
  const mapaFuenteId = new Map<string, string>();

  const traerYRemapearCitas = (citas: CitaFuenteCurricular[]): CitaFuenteCurricular[] =>
    citas.map((cita) => {
      const yaRemapeado = mapaFuenteId.get(cita.fuenteId);
      if (yaRemapeado) return { ...clonarJson(cita), fuenteId: yaRemapeado };

      const src = origen.proyecto.fuentesCurriculares.find((f) => f.id === cita.fuenteId);
      const existente = destino.proyecto.fuentesCurriculares.find((f) => f.id === cita.fuenteId);
      if (existente) {
        const mismaFuente =
          !src ||
          (existente.titulo.trim() === src.titulo.trim() &&
            (existente.identificador ?? "") === (src.identificador ?? ""));
        if (mismaFuente) {
          mapaFuenteId.set(cita.fuenteId, existente.id);
          return clonarJson(cita);
        }
      }
      if (src) {
        const idFinal = idLibreDesdeConjunto(ocupados, src.id);
        mapaFuenteId.set(src.id, idFinal);
        nuevasFuentes.set(idFinal, { ...clonarJson(src), id: idFinal });
        return { ...clonarJson(cita), fuenteId: idFinal };
      }
      return clonarJson(cita);
    });

  if (seleccion.nivel === "macro") {
    const src = origen.proyecto.marcos.find((m) => m.id === seleccion.id);
    if (!src) return { ok: false, motivo: "El marco seleccionado no existe en el respaldo." };
    const nuevoId = idLibreDesdeConjunto(ocupados, `marco_${fnv1a32(`${Date.now()}:${src.id}`)}`);
    const copia: MarcoEducativoInstitucional = {
      ...clonarJson(src),
      id: nuevoId,
      principios: src.principios.map((a) => ({
        ...clonarJson(a),
        id: idLibreDesdeConjunto(ocupados, `${a.id}_imp`),
        citas: traerYRemapearCitas(a.citas)
      })),
      afirmaciones: src.afirmaciones.map((a) => ({
        ...clonarJson(a),
        id: idLibreDesdeConjunto(ocupados, `${a.id}_imp`),
        citas: traerYRemapearCitas(a.citas)
      })),
      finalizado: false,
      origenCopia: { nivel: "macro", id: src.id, nombre: src.nombre || "Marco importado" }
    };
    destino.proyecto.fuentesCurriculares.push(...Array.from(nuevasFuentes.values()));
    destino.proyecto.marcos.push(copia);
    return { ok: true, estado: destino, nuevoId, nombreDoc: copia.nombre || "Marco" };
  }

  if (seleccion.nivel === "meso") {
    const src = origen.proyecto.programas.find((p) => p.id === seleccion.id);
    if (!src) return { ok: false, motivo: "El programa seleccionado no existe en el respaldo." };
    const nuevoId = idLibreDesdeConjunto(ocupados, `programa_${fnv1a32(`${Date.now()}:${src.id}`)}`);
    const remapAf = (lista: ProgramaAcademico["perfilIngreso"]) =>
      lista.map((a) => ({
        ...clonarJson(a),
        id: idLibreDesdeConjunto(ocupados, `${a.id}_imp`),
        citas: traerYRemapearCitas(a.citas)
      }));
    const copia: ProgramaAcademico = {
      ...clonarJson(src),
      id: nuevoId,
      perfilIngreso: remapAf(src.perfilIngreso),
      perfilEgreso: remapAf(src.perfilEgreso),
      resultadosPrograma: remapAf(src.resultadosPrograma),
      finalizado: false,
      origenCopia: { nivel: "meso", id: src.id, nombre: src.nombre || "Programa importado" }
    };
    destino.proyecto.fuentesCurriculares.push(...Array.from(nuevasFuentes.values()));
    destino.proyecto.programas.push(copia);
    return { ok: true, estado: destino, nuevoId, nombreDoc: copia.nombre || "Programa" };
  }

  const src = origen.proyecto.asignaturas.find((a) => a.id === seleccion.id);
  if (!src) return { ok: false, motivo: "La asignatura seleccionada no existe en el respaldo." };
  const nuevoId = idLibreDesdeConjunto(ocupados, `asignatura_${fnv1a32(`${Date.now()}:${src.id}`)}`);
  const micro = clonarJson(src.microcurriculo);
  micro.folio = folioNuevo();
  micro.ident.programa = POR_DEFINIR;
  const copia: Asignatura = {
    id: nuevoId,
    programaId: null,
    microcurriculo: micro,
    finalizado: false,
    origenCopia: {
      nivel: "micro",
      id: src.id,
      nombre: src.microcurriculo.ident.asignatura || "Asignatura importada"
    }
  };
  destino.proyecto.asignaturas.push(copia);
  return {
    ok: true,
    estado: destino,
    nuevoId,
    nombreDoc: micro.ident.asignatura || micro.folio || "Asignatura"
  };
}

/** Nombre sugerido para el archivo descargado. */
export function nombreRespaldo(ahora = new Date()): string {
  const f = (n: number) => String(n).padStart(2, "0");
  return `designconia-respaldo-${ahora.getFullYear()}${f(ahora.getMonth() + 1)}${f(ahora.getDate())}-${f(ahora.getHours())}${f(ahora.getMinutes())}.json`;
}
