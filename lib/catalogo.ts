/**
 * DesignConia — catálogo personal de documentos curriculares.
 *
 * Un solo docente guarda currículos terminados y los reutiliza: los busca
 * por código o nombre, los abre, los marca como finalizados, los duplica
 * como base de otro nuevo o los enlaza con otros documentos del proyecto.
 *
 * Este módulo es puro: no toca localStorage, red ni React. Opera sobre el
 * agregado V3 y devuelve copias nuevas sin mutar la base. La UI decide cómo
 * mostrar, abrir y persistir.
 */

import { coincideConCandidata, folioNuevo, SIN_PRERREQUISITOS } from "./schema.ts";
import {
  esEstadoGuardadoV3,
  idLibreDesdeConjunto,
  idsDelProyecto,
  podarAlineacionesHuerfanas,
  type AfirmacionCurricular,
  type Asignatura,
  type EstadoGuardadoV3,
  type OrigenCopiaDocumento,
  type ProyectoCurricular
} from "./proyecto.ts";
import { claveSinTildes, clonarJson, fnv1a32 } from "./utilidades.ts";

export type NivelCatalogo = "macro" | "meso" | "micro";

export type ItemCatalogo = {
  nivel: NivelCatalogo;
  id: string;
  nombre: string;
  codigo: string;
  finalizado: boolean;
  origenCopia: OrigenCopiaDocumento | null;
};

/** Entrada del catálogo para un documento concreto. */
export function catalogar(proyecto: ProyectoCurricular): ItemCatalogo[] {
  const salida: ItemCatalogo[] = [];
  for (const m of proyecto.marcos) {
    salida.push({
      nivel: "macro",
      id: m.id,
      nombre: m.nombre,
      codigo: "",
      finalizado: m.finalizado === true,
      origenCopia: m.origenCopia ?? null
    });
  }
  for (const p of proyecto.programas) {
    salida.push({
      nivel: "meso",
      id: p.id,
      nombre: p.nombre,
      codigo: p.codigo ?? "",
      finalizado: p.finalizado === true,
      origenCopia: p.origenCopia ?? null
    });
  }
  for (const a of proyecto.asignaturas) {
    salida.push({
      nivel: "micro",
      id: a.id,
      nombre: a.microcurriculo.ident.asignatura,
      codigo: a.microcurriculo.ident.codigo,
      finalizado: a.finalizado === true,
      origenCopia: a.origenCopia ?? null
    });
  }
  return salida;
}

/** Normaliza para buscar sin importar tildes, mayúsculas ni espacios. */
export function normalizarBusqueda(v: string): string {
  return claveSinTildes(v);
}

/**
 * Filtra el catálogo por código o nombre. Vacío = todo. La búsqueda ignora
 * tildes y mayúsculas para que "MAT-101" y "matemáticas" aparezcan igual.
 */
export function buscarCatalogo(items: ItemCatalogo[], consulta: string): ItemCatalogo[] {
  const q = normalizarBusqueda(consulta);
  if (!q) return [...items];
  return items.filter(
    (item) =>
      normalizarBusqueda(item.nombre).includes(q) || normalizarBusqueda(item.codigo).includes(q)
  );
}

function idNuevo(prefijo: string): string {
  return `${prefijo}_${fnv1a32(`${Date.now()}:${Math.random()}:${prefijo}`)}`;
}

/** Todos los ids del proyecto, para no colisionar al duplicar. */
function idsOcupados(proyecto: ProyectoCurricular): Set<string> {
  const ids = new Set<string>([proyecto.id, ...idsDelProyecto(proyecto)]);
  for (const a of proyecto.asignaturas) {
    for (const u of a.microcurriculo.contenido.unidades ?? []) {
      for (const ra of u.resultadosAprendizaje ?? []) ids.add(ra.id);
    }
    for (const c of a.microcurriculo.evaluacion.cortes ?? []) {
      for (const act of c.actividades ?? []) ids.add(act.id);
    }
  }
  return ids;
}

/** Remapea ids de afirmaciones para que la copia no colisione con el original. */
function clonarAfirmaciones(
  items: AfirmacionCurricular[],
  ocupados: Set<string>
): AfirmacionCurricular[] {
  return clonarJson(items).map((a) => ({ ...a, id: idLibreDesdeConjunto(ocupados, `${a.id}_copia`) }));
}

export type ResultadoDuplicado =
  | { ok: true; proyecto: ProyectoCurricular; nuevoId: string }
  | { ok: false; motivo: string };

/**
 * Duplica un documento como base de otro nuevo. El original queda intacto;
 * la copia nace sin finalizar, sin vínculos ni alineaciones, con ids propios
 * y con `origenCopia` apuntando a su fuente. Los códigos se limpian para que
 * el docente defina la identidad del nuevo documento.
 */
export function duplicarDocumento(
  base: ProyectoCurricular,
  nivel: NivelCatalogo,
  id: string
): ResultadoDuplicado {
  const proyecto = clonarJson(base);
  const ocupados = idsOcupados(proyecto);

  if (nivel === "macro") {
    const original = proyecto.marcos.find((m) => m.id === id);
    if (!original) return { ok: false, motivo: "El marco ya no existe." };
    const nuevoId = idLibreDesdeConjunto(ocupados, idNuevo("marco"));
    proyecto.marcos.push({
      ...clonarJson(original),
      id: nuevoId,
      nombre: original.nombre ? `${original.nombre} (copia)` : "Marco (copia)",
      principios: clonarAfirmaciones(original.principios, ocupados),
      afirmaciones: clonarAfirmaciones(original.afirmaciones, ocupados),
      finalizado: false,
      origenCopia: { nivel, id: original.id, nombre: original.nombre || "Marco sin nombre" }
    });
    return { ok: true, proyecto, nuevoId };
  }

  if (nivel === "meso") {
    const original = proyecto.programas.find((p) => p.id === id);
    if (!original) return { ok: false, motivo: "El programa ya no existe." };
    const nuevoId = idLibreDesdeConjunto(ocupados, idNuevo("programa"));
    proyecto.programas.push({
      ...clonarJson(original),
      id: nuevoId,
      nombre: original.nombre ? `${original.nombre} (copia)` : "Programa (copia)",
      codigo: undefined,
      perfilIngreso: clonarAfirmaciones(original.perfilIngreso, ocupados),
      perfilEgreso: clonarAfirmaciones(original.perfilEgreso, ocupados),
      resultadosPrograma: clonarAfirmaciones(original.resultadosPrograma, ocupados),
      finalizado: false,
      origenCopia: { nivel, id: original.id, nombre: original.nombre || "Programa sin nombre" }
    });
    return { ok: true, proyecto, nuevoId };
  }

  const original = proyecto.asignaturas.find((a) => a.id === id);
  if (!original) return { ok: false, motivo: "La asignatura ya no existe." };
  const micro = clonarJson(original.microcurriculo);
  // Remapea RA y actividades para que la trazabilidad de la copia sea suya.
  const mapaRa = new Map<string, string>();
  for (const u of micro.contenido.unidades ?? []) {
    for (const ra of u.resultadosAprendizaje ?? []) {
      const nuevo = idLibreDesdeConjunto(ocupados, `${ra.id}_copia`);
      mapaRa.set(ra.id, nuevo);
      ra.id = nuevo;
    }
  }
  for (const c of micro.evaluacion.cortes ?? []) {
    for (const a of c.actividades ?? []) {
      a.id = idLibreDesdeConjunto(ocupados, `${a.id}_copia`);
      a.mideIds = (a.mideIds ?? []).filter((v) => mapaRa.has(v)).map((v) => mapaRa.get(v) as string);
    }
  }
  const nombreBase =
    micro.ident.asignatura && micro.ident.asignatura !== "[por definir]"
      ? micro.ident.asignatura
      : "Asignatura";
  micro.ident.asignatura = `${nombreBase} (copia)`;
  micro.ident.codigo = "";
  micro.folio = folioNuevo();
  const asignatura: Asignatura = {
    id: idLibreDesdeConjunto(ocupados, idNuevo("asignatura")),
    programaId: original.programaId,
    microcurriculo: micro,
    finalizado: false,
    origenCopia: { nivel, id: original.id, nombre: nombreBase }
  };
  proyecto.asignaturas.push(asignatura);
  return { ok: true, proyecto, nuevoId: asignatura.id };
}

export type ResultadoFinalizado =
  | { ok: true; proyecto: ProyectoCurricular }
  | { ok: false; motivo: string };

/**
 * Marca o desmarca un documento como finalizado. Es una marca del docente
 * para reutilizarlo, no una aprobación oficial: no cambia estados ni citas.
 */
export function marcarFinalizado(
  base: ProyectoCurricular,
  nivel: NivelCatalogo,
  id: string,
  valor: boolean
): ResultadoFinalizado {
  const proyecto = clonarJson(base);
  if (nivel === "macro") {
    const doc = proyecto.marcos.find((m) => m.id === id);
    if (!doc) return { ok: false, motivo: "El marco ya no existe." };
    doc.finalizado = valor;
    return { ok: true, proyecto };
  }
  if (nivel === "meso") {
    const doc = proyecto.programas.find((p) => p.id === id);
    if (!doc) return { ok: false, motivo: "El programa ya no existe." };
    doc.finalizado = valor;
    return { ok: true, proyecto };
  }
  const doc = proyecto.asignaturas.find((a) => a.id === id);
  if (!doc) return { ok: false, motivo: "La asignatura ya no existe." };
  doc.finalizado = valor;
  return { ok: true, proyecto };
}

export type ResultadoEliminacion =
  | { ok: true; estado: EstadoGuardadoV3; nombre: string }
  | { ok: false; motivo: string };

/**
 * Elimina un único documento del proyecto (Marco, Programa o Asignatura)
 * podando vínculos, alineaciones huérfanas, configuración formal y su hilo de
 * conversación, y reubicando `seleccion` si apuntaba al documento borrado.
 */
export function eliminarDocumentoDelEstado(
  base: EstadoGuardadoV3,
  nivel: NivelCatalogo,
  id: string
): ResultadoEliminacion {
  if (!esEstadoGuardadoV3(base)) return { ok: false, motivo: "El estado del proyecto no es válido." };
  const estado = clonarJson(base);
  const p = estado.proyecto;
  let nombre = "";

  if (nivel === "macro") {
    const objetivo = p.marcos.find((m) => m.id === id);
    if (!objetivo) return { ok: false, motivo: "El marco ya no existe." };
    nombre = objetivo.nombre.trim() || "Marco sin nombre";
    p.marcos = p.marcos.filter((m) => m.id !== id);
    p.vinculosProgramaMarco = p.vinculosProgramaMarco.filter((v) => v.marcoId !== id);
    if (p.identidadesPorMarco) {
      delete p.identidadesPorMarco[id];
    }
  } else if (nivel === "meso") {
    const objetivo = p.programas.find((x) => x.id === id);
    if (!objetivo) return { ok: false, motivo: "El programa ya no existe." };
    nombre = objetivo.nombre.trim() || "Programa sin nombre";
    p.programas = p.programas.filter((x) => x.id !== id);
    p.vinculosProgramaMarco = p.vinculosProgramaMarco.filter((v) => v.programaId !== id);
    p.asignaturas = p.asignaturas.map((a) => (a.programaId === id ? { ...a, programaId: null } : a));
  } else {
    const objetivo = p.asignaturas.find((a) => a.id === id);
    if (!objetivo) return { ok: false, motivo: "La asignatura ya no existe." };
    nombre = objetivo.microcurriculo.ident.asignatura.trim() || "Asignatura sin nombre";
    const candidataEliminada = {
      id: objetivo.id,
      nombre: objetivo.microcurriculo.ident.asignatura,
      codigo: objetivo.microcurriculo.ident.codigo,
      semestre: objetivo.microcurriculo.ident.semestre,
      programaId: objetivo.programaId
    };
    p.asignaturas = p.asignaturas
      .filter((a) => a.id !== id)
      .map((a) => {
        const prev = a.microcurriculo.ident.prerrequisitos;
        const limpios = prev.filter((req) => !coincideConCandidata(req, candidataEliminada));
        if (limpios.length === prev.length) return a;
        return {
          ...a,
          microcurriculo: {
            ...a.microcurriculo,
            ident: {
              ...a.microcurriculo.ident,
              prerrequisitos: limpios.length > 0 ? limpios : [SIN_PRERREQUISITOS]
            }
          }
        };
      });
  }

  p.alineaciones = podarAlineacionesHuerfanas(p);
  if (p.configuracionesFormales) {
    p.configuracionesFormales = p.configuracionesFormales.filter(
      (c) => !(c.nivel === nivel && c.documentoId === id)
    );
  }
  if (p.disenos) {
    p.disenos = p.disenos.filter((d) => !(d.nivel === nivel && d.documentoId === id));
  }
  delete estado.conversaciones[`${nivel}:${id}`];

  if (estado.seleccion.modulo === nivel && estado.seleccion.documentoId === id) {
    delete estado.conversaciones.inicio;
    estado.seleccion = { modulo: "inicio", documentoId: null };
  }

  if (!esEstadoGuardadoV3(estado)) return { ok: false, motivo: "No se pudo reajustar el proyecto." };
  return { ok: true, estado, nombre };
}
