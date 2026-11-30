/**
 * DesignConia — modelo puro de árboles curriculares y mapa gráfico por raíz.
 *
 * Agrupa un proyecto multi-marco en árboles independientes (un árbol por Marco,
 * un árbol por Programa sin marco y una vista para asignaturas sin vincular),
 * generando nodos, conexiones jerárquicas, aristas de prerrequisitos y
 * recortes válidos para exportar o respaldar un árbol concreto.
 *
 * Módulo puro: no accede a DOM, localStorage, red ni React.
 */

import { coincideConCandidata, extraerNumeroSemestre, rasDelMicro } from "./schema.ts";
import { seccionMacroCompleta } from "./macro.ts";
import { seccionMesoCompleta } from "./meso.ts";
import {
  esEstadoGuardadoV3,
  podarAlineacionesHuerfanas,
  type EstadoGuardadoV3,
  type MarcoEducativoInstitucional,
  type ProgramaAcademico,
  type ProyectoCurricular
} from "./proyecto.ts";
import { clonarJson } from "./utilidades.ts";

export type RaizArbol =
  | { tipo: "marco"; id: string }
  | { tipo: "programa_independiente"; id: string }
  | { tipo: "sin_vincular"; id: "sin_vincular" };

export type ResumenArbol = {
  clave: string;
  raiz: RaizArbol;
  titulo: string;
  subtitulo: string;
  programasCount: number;
  asignaturasCount: number;
};

export type NodoMapa = {
  id: string;
  nivel: "macro" | "meso" | "micro";
  titulo: string;
  codigo: string;
  subtitulo: string;
  estadoLabel: string;
  finalizado: boolean;
  semestreNum: number | null;
  semestreTexto: string;
  padreId: string | null;
  alineados: number;
  totalAlineables: number;
  completo: boolean;
};

export type AristaMapa = {
  id: string;
  tipo: "jerarquia" | "prerrequisito";
  origenId: string;
  destinoId: string;
};

export type DatosMapaArbol = {
  resumen: ResumenArbol;
  marco: NodoMapa | null;
  programas: NodoMapa[];
  asignaturasPorPrograma: Record<string, NodoMapa[]>;
  asignaturasSueltas: NodoMapa[];
  aristasJerarquia: AristaMapa[];
  aristasPrerrequisito: AristaMapa[];
};

const ETIQUETA_ESTADO: Record<string, string> = {
  vigente: "Vigente",
  borrador: "Borrador",
  archivado: "Archivado",
  pendiente_legado: "Pendiente"
};

/** Devuelve el marco principal activo de un programa (o el primero activo), si existe en el proyecto. */
export function marcoPrincipalDePrograma(proyecto: ProyectoCurricular, programaId: string): string | null {
  const marcosIds = new Set(proyecto.marcos.map((m) => m.id));
  const principal = proyecto.vinculosProgramaMarco.find(
    (v) => v.programaId === programaId && v.estado === "activo" && v.principal && marcosIds.has(v.marcoId)
  );
  if (principal) return principal.marcoId;
  const activo = proyecto.vinculosProgramaMarco.find(
    (v) => v.programaId === programaId && v.estado === "activo" && marcosIds.has(v.marcoId)
  );
  return activo?.marcoId ?? null;
}

/** Lista todos los árboles independientes del proyecto (un árbol por raíz). */
export function listarArbolesProyecto(proyecto: ProyectoCurricular): ResumenArbol[] {
  const salida: ResumenArbol[] = [];
  const progPorMarco = new Map<string, ProgramaAcademico[]>();
  const progIndependientes: ProgramaAcademico[] = [];

  for (const p of proyecto.programas) {
    const marcoId = marcoPrincipalDePrograma(proyecto, p.id);
    if (marcoId) {
      const lista = progPorMarco.get(marcoId) ?? [];
      lista.push(p);
      progPorMarco.set(marcoId, lista);
    } else {
      progIndependientes.push(p);
    }
  }

  for (const m of proyecto.marcos) {
    const progs = progPorMarco.get(m.id) ?? [];
    const progIds = new Set(progs.map((p) => p.id));
    const asigs = proyecto.asignaturas.filter((a) => a.programaId && progIds.has(a.programaId));
    salida.push({
      clave: `marco:${m.id}`,
      raiz: { tipo: "marco", id: m.id },
      titulo: m.nombre.trim() || "Marco sin nombre",
      subtitulo: `${progs.length} programa${progs.length === 1 ? "" : "s"} · ${asigs.length} asignatura${asigs.length === 1 ? "" : "s"}`,
      programasCount: progs.length,
      asignaturasCount: asigs.length
    });
  }

  for (const p of progIndependientes) {
    const asigs = proyecto.asignaturas.filter((a) => a.programaId === p.id);
    salida.push({
      clave: `programa:${p.id}`,
      raiz: { tipo: "programa_independiente", id: p.id },
      titulo: p.nombre.trim() || "Programa sin nombre",
      subtitulo: `Programa sin marco · ${asigs.length} asignatura${asigs.length === 1 ? "" : "s"}`,
      programasCount: 1,
      asignaturasCount: asigs.length
    });
  }

  const progIdsExistentes = new Set(proyecto.programas.map((p) => p.id));
  const sueltas = proyecto.asignaturas.filter((a) => !a.programaId || !progIdsExistentes.has(a.programaId));
  if (sueltas.length > 0) {
    salida.push({
      clave: "sin_vincular",
      raiz: { tipo: "sin_vincular", id: "sin_vincular" },
      titulo: "Asignaturas sin vincular",
      subtitulo: `${sueltas.length} asignatura${sueltas.length === 1 ? "" : "s"} sin programa`,
      programasCount: 0,
      asignaturasCount: sueltas.length
    });
  }

  return salida;
}

function crearNodoMarco(m: MarcoEducativoInstitucional): NodoMapa {
  const confirmados = m.principios.filter((p) => p.estado !== "sin_confirmar").length;
  return {
    id: m.id,
    nivel: "macro",
    titulo: m.nombre.trim() || "Marco sin nombre",
    codigo: m.version.trim() || "",
    subtitulo: m.emisor?.trim() || "Marco educativo institucional",
    estadoLabel: ETIQUETA_ESTADO[m.estado] ?? m.estado,
    finalizado: m.finalizado === true,
    semestreNum: null,
    semestreTexto: "",
    padreId: null,
    alineados: confirmados,
    totalAlineables: m.principios.length,
    completo: seccionMacroCompleta(m, "identidad") && seccionMacroCompleta(m, "principios")
  };
}

function crearNodoPrograma(
  p: ProgramaAcademico,
  padreId: string | null,
  proyecto: ProyectoCurricular
): NodoMapa {
  const resultadosIds = new Set(p.resultadosPrograma.map((r) => r.id));
  const alineadosSet = new Set<string>();
  for (const a of proyecto.alineaciones) {
    if (
      a.origen.tipo === "principio_marco" &&
      a.destino.tipo === "resultado_programa" &&
      resultadosIds.has(a.destino.id) &&
      (!a.destino.contextoId || a.destino.contextoId === p.id)
    ) {
      alineadosSet.add(a.destino.id);
    }
  }
  return {
    id: p.id,
    nivel: "meso",
    titulo: p.nombre.trim() || "Programa sin nombre",
    codigo: p.codigo?.trim() ?? "",
    subtitulo: padreId ? "Vinculado al marco" : "Programa independiente",
    estadoLabel: ETIQUETA_ESTADO[p.estado] ?? p.estado,
    finalizado: p.finalizado === true,
    semestreNum: null,
    semestreTexto: "",
    padreId,
    alineados: alineadosSet.size,
    totalAlineables: p.resultadosPrograma.length,
    completo:
      seccionMesoCompleta(p, "identidad") &&
      seccionMesoCompleta(p, "perfiles") &&
      seccionMesoCompleta(p, "resultados")
  };
}

function crearNodoAsignatura(
  a: ProyectoCurricular["asignaturas"][number],
  padreId: string | null,
  proyecto: ProyectoCurricular
): NodoMapa {
  const micro = a.microcurriculo;
  const ras = rasDelMicro(micro);
  const rasIds = new Set(ras.map((r) => r.id));
  const alineadosSet = new Set<string>();
  for (const al of proyecto.alineaciones) {
    if (
      al.origen.tipo === "resultado_programa" &&
      al.destino.tipo === "ra_micro" &&
      rasIds.has(al.destino.id) &&
      (!al.destino.contextoId || al.destino.contextoId === a.id)
    ) {
      alineadosSet.add(al.destino.id);
    }
  }
  const semTexto = micro.ident.semestre.trim();
  const semNum = extraerNumeroSemestre(semTexto);
  const horas = micro.ident.horas.teoricas + micro.ident.horas.practicas + micro.ident.horas.independientes;
  return {
    id: a.id,
    nivel: "micro",
    titulo: micro.ident.asignatura.trim() || "Asignatura sin nombre",
    codigo: micro.ident.codigo.trim(),
    subtitulo: `${micro.ident.creditos} cr. · ${horas} h`,
    estadoLabel: a.finalizado ? "Finalizado" : "Borrador",
    finalizado: a.finalizado === true,
    semestreNum: semNum,
    semestreTexto: semNum !== null ? `S${semNum}` : semTexto && semTexto !== "[por definir]" ? semTexto : "Sin sem.",
    padreId,
    alineados: alineadosSet.size,
    totalAlineables: ras.length,
    completo: a.finalizado === true
  };
}

function ordenarNodosAsignatura(lista: NodoMapa[]): NodoMapa[] {
  return [...lista].sort((x, y) => {
    const sx = x.semestreNum ?? 99;
    const sy = y.semestreNum ?? 99;
    if (sx !== sy) return sx - sy;
    return x.titulo.localeCompare(y.titulo, "es");
  });
}

/** Construye los nodos y conexiones de un único árbol curricular seleccionado. */
export function construirMapaArbol(
  proyecto: ProyectoCurricular,
  claveSeleccionada?: string | null
): DatosMapaArbol | null {
  const arboles = listarArbolesProyecto(proyecto);
  if (arboles.length === 0) return null;
  const resumen =
    (claveSeleccionada ? arboles.find((a) => a.clave === claveSeleccionada) : null) ?? arboles[0];

  let marcoNodo: NodoMapa | null = null;
  let programasLista: ProgramaAcademico[] = [];
  let asigLista: ProyectoCurricular["asignaturas"] = [];

  if (resumen.raiz.tipo === "marco") {
    const mId = resumen.raiz.id;
    const m = proyecto.marcos.find((x) => x.id === mId);
    if (!m) return null;
    marcoNodo = crearNodoMarco(m);
    programasLista = proyecto.programas.filter((p) => marcoPrincipalDePrograma(proyecto, p.id) === mId);
    const progIds = new Set(programasLista.map((p) => p.id));
    asigLista = proyecto.asignaturas.filter((a) => a.programaId && progIds.has(a.programaId));
  } else if (resumen.raiz.tipo === "programa_independiente") {
    const pId = resumen.raiz.id;
    const p = proyecto.programas.find((x) => x.id === pId);
    if (!p) return null;
    programasLista = [p];
    asigLista = proyecto.asignaturas.filter((a) => a.programaId === pId);
  } else {
    const progIdsExistentes = new Set(proyecto.programas.map((p) => p.id));
    asigLista = proyecto.asignaturas.filter((a) => !a.programaId || !progIdsExistentes.has(a.programaId));
  }

  const programas = programasLista.map((p) => crearNodoPrograma(p, marcoNodo?.id ?? null, proyecto));
  const asignaturasPorPrograma: Record<string, NodoMapa[]> = {};
  for (const p of programasLista) asignaturasPorPrograma[p.id] = [];

  const asignaturasSueltas: NodoMapa[] = [];
  const aristasJerarquia: AristaMapa[] = [];

  if (marcoNodo) {
    for (const p of programas) {
      aristasJerarquia.push({
        id: `jer:${marcoNodo.id}->${p.id}`,
        tipo: "jerarquia",
        origenId: marcoNodo.id,
        destinoId: p.id
      });
    }
  }

  for (const a of asigLista) {
    const padreProgId = a.programaId && asignaturasPorPrograma[a.programaId] ? a.programaId : null;
    const nodo = crearNodoAsignatura(a, padreProgId, proyecto);
    if (padreProgId) {
      asignaturasPorPrograma[padreProgId].push(nodo);
      aristasJerarquia.push({
        id: `jer:${padreProgId}->${a.id}`,
        tipo: "jerarquia",
        origenId: padreProgId,
        destinoId: a.id
      });
    } else {
      asignaturasSueltas.push(nodo);
    }
  }

  for (const k of Object.keys(asignaturasPorPrograma)) {
    asignaturasPorPrograma[k] = ordenarNodosAsignatura(asignaturasPorPrograma[k]);
  }
  const sueltasOrdenadas = ordenarNodosAsignatura(asignaturasSueltas);

  // Aristas de prerrequisitos solo entre asignaturas dentro de este mismo árbol.
  const aristasPrerrequisito: AristaMapa[] = [];
  const candidatas = asigLista.map((a) => ({
    id: a.id,
    nombre: a.microcurriculo.ident.asignatura,
    codigo: a.microcurriculo.ident.codigo,
    semestre: a.microcurriculo.ident.semestre,
    programaId: a.programaId
  }));
  for (const destino of asigLista) {
    for (const reqTexto of destino.microcurriculo.ident.prerrequisitos) {
      for (const origen of candidatas) {
        if (origen.id === destino.id) continue;
        if (coincideConCandidata(reqTexto, origen)) {
          aristasPrerrequisito.push({
            id: `pre:${origen.id}->${destino.id}`,
            tipo: "prerrequisito",
            origenId: origen.id,
            destinoId: destino.id
          });
        }
      }
    }
  }

  return {
    resumen,
    marco: marcoNodo,
    programas,
    asignaturasPorPrograma,
    asignaturasSueltas: sueltasOrdenadas,
    aristasJerarquia,
    aristasPrerrequisito
  };
}

/**
 * Recorta el agregado V3 completo dejando únicamente los documentos, fuentes,
 * alineaciones y conversaciones de un único árbol (para exportar expediente o
 * respaldo parcial sin mezclar otros planes).
 */
export function filtrarEstadoPorArbol(
  base: EstadoGuardadoV3,
  claveSeleccionada: string
): { estado: EstadoGuardadoV3; nombre: string } | null {
  const mapa = construirMapaArbol(base.proyecto, claveSeleccionada);
  if (!mapa || mapa.resumen.clave !== claveSeleccionada) return null;

  const estado = clonarJson(base);
  estado.proyecto.nombre = mapa.resumen.titulo;
  const marcoId = mapa.marco?.id ?? null;
  const progIds = new Set(mapa.programas.map((p) => p.id));
  const asigIds = new Set<string>([
    ...Object.values(mapa.asignaturasPorPrograma).flatMap((l) => l.map((a) => a.id)),
    ...mapa.asignaturasSueltas.map((a) => a.id)
  ]);

  estado.proyecto.marcos = marcoId ? estado.proyecto.marcos.filter((m) => m.id === marcoId) : [];
  estado.proyecto.programas = estado.proyecto.programas.filter((p) => progIds.has(p.id));
  estado.proyecto.asignaturas = estado.proyecto.asignaturas.filter((a) => asigIds.has(a.id));
  estado.proyecto.vinculosProgramaMarco = estado.proyecto.vinculosProgramaMarco.filter(
    (v) => v.estado === "activo" && progIds.has(v.programaId) && (!marcoId || v.marcoId === marcoId)
  );

  // Conservar únicamente las fuentes curriculares citadas en el marco o programas del árbol.
  const fuentesUsadas = new Set<string>();
  for (const m of estado.proyecto.marcos) {
    for (const a of [...m.principios, ...m.afirmaciones]) {
      for (const c of a.citas) fuentesUsadas.add(c.fuenteId);
    }
  }
  for (const p of estado.proyecto.programas) {
    for (const a of [...p.perfilIngreso, ...p.perfilEgreso, ...p.resultadosPrograma]) {
      for (const c of a.citas) fuentesUsadas.add(c.fuenteId);
    }
  }
  estado.proyecto.fuentesCurriculares = estado.proyecto.fuentesCurriculares.filter((f) =>
    fuentesUsadas.has(f.id)
  );

  estado.proyecto.alineaciones = podarAlineacionesHuerfanas(estado.proyecto);
  if (estado.proyecto.identidadesPorMarco) {
    if (marcoId && estado.proyecto.identidadesPorMarco[marcoId]) {
      estado.proyecto.identidadesPorMarco = { [marcoId]: estado.proyecto.identidadesPorMarco[marcoId] };
    } else {
      delete estado.proyecto.identidadesPorMarco;
    }
  }
  if (estado.proyecto.configuracionesFormales) {
    estado.proyecto.configuracionesFormales = estado.proyecto.configuracionesFormales.filter(
      (c) =>
        (c.nivel === "macro" && c.documentoId === marcoId) ||
        (c.nivel === "meso" && progIds.has(c.documentoId)) ||
        (c.nivel === "micro" && asigIds.has(c.documentoId))
    );
  }

  const scopesValidos = new Set<string>(["inicio"]);
  if (marcoId) scopesValidos.add(`macro:${marcoId}`);
  for (const id of Array.from(progIds)) scopesValidos.add(`meso:${id}`);
  for (const id of Array.from(asigIds)) scopesValidos.add(`micro:${id}`);
  for (const clave of Object.keys(estado.conversaciones)) {
    if (!scopesValidos.has(clave)) delete estado.conversaciones[clave];
  }

  if (marcoId) {
    estado.seleccion = { modulo: "macro", documentoId: marcoId };
  } else if (estado.proyecto.programas[0]) {
    estado.seleccion = { modulo: "meso", documentoId: estado.proyecto.programas[0].id };
  } else if (estado.proyecto.asignaturas[0]) {
    estado.seleccion = { modulo: "micro", documentoId: estado.proyecto.asignaturas[0].id };
  } else {
    estado.seleccion = { modulo: "inicio", documentoId: null };
  }

  if (!esEstadoGuardadoV3(estado)) return null;
  return { estado, nombre: mapa.resumen.titulo };
}
