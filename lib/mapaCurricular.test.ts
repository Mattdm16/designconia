/**
 * Suite autónoma para agrupación de árboles y mapa gráfico curricular.
 * Uso: node lib/mapaCurricular.test.ts
 */

import {
  construirMapaArbol,
  filtrarEstadoPorArbol,
  listarArbolesProyecto,
  marcoPrincipalDePrograma
} from "./mapaCurricular.ts";
import { crearEstadoGuardadoV3Vacio } from "./estadoMicro.ts";
import { normalizarMarco } from "./macro.ts";
import { normalizarPrograma } from "./meso.ts";
import { esEstadoGuardadoV3, type EstadoGuardadoV3, type ProyectoCurricular } from "./proyecto.ts";
import { normalizarMicrocurriculo } from "./schema.ts";

type Caso = { nombre: string; fn: () => void };
const casos: Caso[] = [];

function prueba(nombre: string, fn: () => void) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

function proyectoMultiArbol(): EstadoGuardadoV3 {
  const m1 = { ...normalizarMarco({ nombre: "Modelo 2026", version: "2026", estado: "vigente" }), id: "marco-1" };
  const m2 = { ...normalizarMarco({ nombre: "Modelo Posgrado", version: "2025", estado: "borrador" }), id: "marco-2" };
  const p1 = { ...normalizarPrograma({ nombre: "Licenciatura en Administración", codigo: "LAD" }), id: "prog-1" };
  const p2 = { ...normalizarPrograma({ nombre: "Maestría en Finanzas", codigo: "MFI" }), id: "prog-2" };
  const pIndep = { ...normalizarPrograma({ nombre: "Diplomado en Datos", codigo: "DD" }), id: "prog-3" };

  const micro1 = normalizarMicrocurriculo({
    folio: "MC-1",
    ident: {
      asignatura: "Administración I",
      codigo: "ADM-101",
      programa: "Licenciatura en Administración",
      semestre: "1",
      prerrequisitos: ["Sin prerrequisitos"]
    }
  });
  const micro2 = normalizarMicrocurriculo({
    folio: "MC-2",
    ident: {
      asignatura: "Administración II",
      codigo: "ADM-201",
      programa: "Licenciatura en Administración",
      semestre: "2",
      prerrequisitos: ["Administración I (ADM-101)"]
    }
  });
  const microPosgrado = normalizarMicrocurriculo({
    folio: "MC-3",
    ident: {
      asignatura: "Finanzas Corporativas",
      codigo: "FIN-501",
      programa: "Maestría en Finanzas",
      semestre: "1"
    }
  });
  const microSuelta = normalizarMicrocurriculo({
    folio: "MC-4",
    ident: { asignatura: "Electiva Libre", codigo: "EL-1", semestre: "3" }
  });

  const proyecto: ProyectoCurricular = {
    id: "proy-multi",
    nombre: "Proyecto Multi",
    marcos: [m1, m2],
    programas: [p1, p2, pIndep],
    asignaturas: [
      { id: "a1", programaId: p1.id, microcurriculo: micro1, finalizado: true, origenCopia: null },
      { id: "a2", programaId: p1.id, microcurriculo: micro2, finalizado: false, origenCopia: null },
      { id: "a3", programaId: p2.id, microcurriculo: microPosgrado, finalizado: false, origenCopia: null },
      { id: "a4", programaId: null, microcurriculo: microSuelta, finalizado: false, origenCopia: null }
    ],
    fuentesCurriculares: [],
    vinculosProgramaMarco: [
      { id: "v1", programaId: p1.id, marcoId: m1.id, vigencia: null, estado: "activo", principal: true },
      { id: "v2", programaId: p2.id, marcoId: m2.id, vigencia: null, estado: "activo", principal: true }
    ],
    alineaciones: [],
    brandKits: [],
    disenos: []
  };

  return {
    ...crearEstadoGuardadoV3Vacio("proy-multi"),
    proyecto,
    seleccion: { modulo: "macro", documentoId: m1.id }
  };
}

prueba("listarArbolesProyecto separa marcos, programa independiente y sueltas", () => {
  const { proyecto } = proyectoMultiArbol();
  const arboles = listarArbolesProyecto(proyecto);
  assert(arboles.length === 4, "2 marcos + 1 programa independiente + 1 sin vincular");
  assert(arboles[0].clave === `marco:${proyecto.marcos[0].id}` && arboles[0].asignaturasCount === 2, "árbol marco 1");
  assert(arboles[1].clave === `marco:${proyecto.marcos[1].id}` && arboles[1].asignaturasCount === 1, "árbol marco 2");
  assert(arboles[2].raiz.tipo === "programa_independiente", "programa independiente separado");
  assert(arboles[3].raiz.tipo === "sin_vincular" && arboles[3].asignaturasCount === 1, "asignatura suelta aparte");
});

prueba("construirMapaArbol aísla un solo árbol y detecta prerrequisitos internos", () => {
  const { proyecto } = proyectoMultiArbol();
  const mapa1 = construirMapaArbol(proyecto, `marco:${proyecto.marcos[0].id}`);
  assert(mapa1 !== null, "mapa 1 existe");
  assert(mapa1.marco?.titulo === "Modelo 2026", "marco correcto");
  assert(mapa1.programas.length === 1 && mapa1.programas[0].titulo === "Licenciatura en Administración", "solo p1");
  const asigsP1 = mapa1.asignaturasPorPrograma[mapa1.programas[0].id];
  assert(asigsP1.length === 2, "dos asignaturas en p1");
  assert(asigsP1[0].id === "a1" && asigsP1[1].id === "a2", "ordenadas por semestre S1 -> S2");
  assert(
    mapa1.aristasPrerrequisito.length === 1 &&
      mapa1.aristasPrerrequisito[0].origenId === "a1" &&
      mapa1.aristasPrerrequisito[0].destinoId === "a2",
    "detecta arista de prerrequisito a1 -> a2"
  );

  const mapa2 = construirMapaArbol(proyecto, `marco:${proyecto.marcos[1].id}`);
  assert(mapa2 !== null && mapa2.programas.length === 1 && mapa2.programas[0].titulo === "Maestría en Finanzas", "aísla marco 2");
  assert(marcoPrincipalDePrograma(proyecto, proyecto.programas[2].id) === null, "pIndep sin marco");
});

prueba("filtrarEstadoPorArbol recorta un estado V3 válido solo para ese árbol", () => {
  const base = proyectoMultiArbol();
  const recorte = filtrarEstadoPorArbol(base, `marco:${base.proyecto.marcos[0].id}`);
  assert(recorte !== null, "recorte generado");
  assert(esEstadoGuardadoV3(recorte.estado), "el recorte es EstadoGuardadoV3 válido");
  assert(recorte.estado.proyecto.marcos.length === 1, "solo un marco");
  assert(recorte.estado.proyecto.programas.length === 1, "solo programas de ese marco");
  assert(recorte.estado.proyecto.asignaturas.length === 2, "solo asignaturas de ese marco");
});

let fallos = 0;
for (const caso of casos) {
  try {
    caso.fn();
    console.log(`✓ ${caso.nombre}`);
  } catch (error) {
    fallos++;
    console.error(`✗ ${caso.nombre}`);
    console.error(error instanceof Error ? error.message : String(error));
  }
}
if (fallos > 0) {
  console.error(`\n${fallos}/${casos.length} prueba(s) fallaron.`);
  process.exitCode = 1;
} else {
  console.log(`\n${casos.length} prueba(s) pasaron.`);
}
