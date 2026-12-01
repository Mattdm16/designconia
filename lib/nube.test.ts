/**
 * Suite autónoma para la capa nube (multi-proyecto, validación y Auth helpers).
 * Uso: node lib/nube.test.ts
 *
 * No toca red ni variables de entorno: solo las funciones puras.
 */

import {
  construirFilaProyecto,
  construirFilaProyectoNube,
  nombreSugeridoDeEstado,
  normalizarNombreProyectoNube,
  normalizarUrlSupabase,
  traducirErrorAuth,
  validarFilaProyecto,
  validarResumenProyectoNube
} from "./nube.ts";
import type { EstadoGuardadoV3 } from "./proyecto.ts";
import { normalizarMicrocurriculo } from "./schema.ts";

type Caso = { nombre: string; fn: () => void };
const casos: Caso[] = [];

function prueba(nombre: string, fn: () => void) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

function estadoValido(nombreProyecto = "Proyecto"): EstadoGuardadoV3 {
  return {
    version: 3,
    proyecto: {
      id: "proyecto-1",
      nombre: nombreProyecto,
      marcos: [],
      programas: [],
      asignaturas: [
        {
          id: "asig-1",
          programaId: null,
          microcurriculo: normalizarMicrocurriculo({
            folio: "MC-1",
            ident: {
              asignatura: "Álgebra",
              codigo: "MAT-101",
              programa: "Ingeniería",
              creditos: 3,
              horas: { teoricas: 32, practicas: 32, independientes: 64 },
              prerrequisitos: ["Ninguno"],
              semestre: "Primero"
            },
            justificacion: "Base del razonamiento formal en la carrera universitaria.",
            objetivos: { generales: ["Razonar"], especificas: ["Demostrar"] },
            contenido: { unidades: [] },
            secuencia: { sesiones: [] },
            metodologia: { estrategias: [] },
            evaluacion: { cortes: [] },
            bibliografia: { obligatorias: [], complementarias: [], recursos: [] }
          }),
          finalizado: false,
          origenCopia: null
        }
      ],
      fuentesCurriculares: [],
      vinculosProgramaMarco: [],
      alineaciones: [],
      brandKits: [],
      disenos: []
    },
    seleccion: { modulo: "micro", documentoId: "asig-1" },
    conversaciones: {}
  };
}

prueba("construirFilaProyecto arma la fila del propietario", () => {
  const fila = construirFilaProyecto("uid-1", estadoValido(), "0.1.0");
  assert(fila.owner_id === "uid-1", "propietario intacto");
  assert(fila.app_version === "0.1.0", "versión registrada");
  assert(fila.datos.proyecto.id === "proyecto-1", "el agregado viaja completo");
});

prueba("construirFilaProyectoNube calcula conteos y nombre sugerido", () => {
  const sinNombre = construirFilaProyectoNube("uid-1", estadoValido("Proyecto"), "0.1.0");
  assert(sinNombre.nombre === "Álgebra", "sugiere el nombre del primer documento si el proyecto es genérico");
  assert(sinNombre.total_marcos === 0 && sinNombre.total_programas === 0 && sinNombre.total_asignaturas === 1, "conteos exactos");
  assert(sinNombre.id === undefined, "sin id en creación nueva");

  const conNombre = construirFilaProyectoNube("uid-1", estadoValido("Plan 2027"), "0.1.0", {
    id: "uuid-99",
    nombre: "  Ingeniería   2027 "
  });
  assert(conNombre.id === "uuid-99", "conserva id en actualización");
  assert(conNombre.nombre === "Ingeniería 2027", "normaliza espacios del nombre");
});

prueba("construirFilaProyecto rechaza estado inválido o sin dueño", () => {
  let lanzoEstado = false;
  try {
    construirFilaProyecto("uid-1", { version: 2 } as never, "0.1.0");
  } catch {
    lanzoEstado = true;
  }
  assert(lanzoEstado, "estado no V3 se rechaza");
  let lanzoDueno = false;
  try {
    construirFilaProyecto("  ", estadoValido(), "0.1.0");
  } catch {
    lanzoDueno = true;
  }
  assert(lanzoDueno, "sin propietario se rechaza");
});

prueba("validarFilaProyecto y validarResumenProyectoNube rechazan basura", () => {
  const estado = estadoValido();
  assert(validarFilaProyecto({ datos: estado }) !== null, "fila válida se acepta");
  assert(validarFilaProyecto({ datos: { version: 2 } }) === null, "versión vieja se rechaza");
  assert(validarFilaProyecto(null) === null, "nulo se rechaza");
  assert(validarFilaProyecto("texto") === null, "texto se rechaza");
  assert(validarFilaProyecto({ datos: "cadena" }) === null, "datos no objeto se rechaza");

  const resumen = validarResumenProyectoNube({
    id: "proj-1",
    nombre: "Curricular 2026",
    total_marcos: 2,
    total_programas: 3,
    total_asignaturas: 12,
    actualizado_en: "2026-11-30T12:00:00Z"
  });
  assert(
    resumen !== null && resumen.totalMarcos === 2 && resumen.totalAsignaturas === 12,
    "resumen válido se normaliza"
  );
  assert(validarResumenProyectoNube({ nombre: "Sin id" }) === null, "resumen sin id se rechaza");
  assert(normalizarNombreProyectoNube("   ", "Respaldo").length > 0, "nombre vacío usa respaldo");
  assert(nombreSugeridoDeEstado(estadoValido("Mi Carrera")) === "Mi Carrera", "respeta nombre explícito");
  assert(traducirErrorAuth("Invalid login credentials").includes("incorrectos"), "traduce errores Auth");
  assert(
    normalizarUrlSupabase("https://abcxyz.supabase.co/rest/v1/") === "https://abcxyz.supabase.co",
    "normalizarUrlSupabase limpia rutas como /rest/v1"
  );
});

/* ---------------------------------------------------------------- */
/* Runner                                                            */
/* ---------------------------------------------------------------- */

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
