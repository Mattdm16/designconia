/**
 * Suite autónoma para el respaldo JSON descargable y restaurable.
 * Uso: node lib/respaldo.test.ts
 */

import { esEstadoGuardadoV3, type EstadoGuardadoV3 } from "./proyecto.ts";
import {
  MAX_RESPALDO_BYTES,
  fusionarDocumentoDesdeRespaldo,
  nombreRespaldo,
  parsearRespaldo,
  serializarRespaldo
} from "./respaldo.ts";
import { normalizarMicrocurriculo } from "./schema.ts";

type Caso = { nombre: string; fn: () => void };
const casos: Caso[] = [];

function prueba(nombre: string, fn: () => void) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

function estadoValido(): EstadoGuardadoV3 {
  const estado: EstadoGuardadoV3 = {
    version: 3,
    proyecto: {
      id: "proyecto-1",
      nombre: "Proyecto",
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
  assert(esEstadoGuardadoV3(estado), "el fixture debe ser un V3 válido");
  return estado;
}

prueba("serializar y parsear redondea el estado intacto", () => {
  const estado = estadoValido();
  const texto = serializarRespaldo(estado);
  assert(typeof texto === "string" && texto.length > 100, "produce un JSON no vacío");
  const r = parsearRespaldo(texto);
  assert(r.ok, "el propio respaldo se acepta");
  if (!r.ok) return;
  assert(
    JSON.stringify(r.estado) === JSON.stringify(estado),
    "el estado restaurado es idéntico"
  );
});

prueba("acepta un V3 sin envoltorio por compatibilidad", () => {
  const estado = estadoValido();
  const r = parsearRespaldo(JSON.stringify(estado));
  assert(r.ok, "el V3 directo se acepta");
});

prueba("rechaza basura sin tocar nada", () => {
  const mal1 = parsearRespaldo("esto no es json {");
  assert(!mal1.ok, "texto roto se rechaza");
  const mal2 = parsearRespaldo(JSON.stringify({ version: 3 }));
  assert(!mal2.ok, "objeto ajeno se rechaza");
  const mal3 = parsearRespaldo(JSON.stringify({ respaldoDesignConia: 1, guardado: { version: 2 } }));
  assert(!mal3.ok, "versión vieja se rechaza");
  const grande = parsearRespaldo("x".repeat(MAX_RESPALDO_BYTES + 1));
  assert(!grande.ok, "respaldo por encima de 15 MB se rechaza");
});

prueba("nombreRespaldo es estable y con fecha", () => {
  const nombre = nombreRespaldo(new Date(2026, 4, 9, 8, 5));
  assert(nombre === "designconia-respaldo-20260509-0805.json", `formato esperado, llegó ${nombre}`);
});

prueba("fusionarDocumentoDesdeRespaldo importa una asignatura sin sobrescribir las existentes", () => {
  const actual = estadoValido();
  const origen = estadoValido();
  origen.proyecto.asignaturas[0].microcurriculo.ident.asignatura = "Cálculo Diferencial";
  const r = fusionarDocumentoDesdeRespaldo(actual, origen, { nivel: "micro", id: "asig-1" });
  assert(r.ok, "importación selectiva válida");
  if (!r.ok) return;
  assert(r.estado.proyecto.asignaturas.length === 2, "conserva la asignatura actual e incorpora la importada");
  assert(r.nuevoId !== "asig-1", "asigna un id nuevo sin colisionar");
  assert(r.nombreDoc === "Cálculo Diferencial", "devuelve el nombre del documento importado");
  const importada = r.estado.proyecto.asignaturas.find((a) => a.id === r.nuevoId);
  assert(importada?.programaId === null, "nace independiente");
  assert(
    importada?.microcurriculo.ident.programa === "[por definir]",
    "no conserva el texto de un programa al que no está vinculada"
  );
  assert(esEstadoGuardadoV3(r.estado), "el estado combinado sigue siendo V3 válido");
});

prueba("fusionarDocumentoDesdeRespaldo remapea fuenteId si colisiona con una fuente distinta", () => {
  const actual = estadoValido();
  actual.proyecto.fuentesCurriculares.push({
    id: "fuente_1",
    titulo: "Plan Destino Distinto",
    tipo: "modelo_educativo"
  });
  const origen = estadoValido();
  origen.proyecto.fuentesCurriculares.push({
    id: "fuente_1",
    titulo: "Modelo Origen Real",
    tipo: "modelo_educativo"
  });
  origen.proyecto.marcos.push({
    id: "marco_origen",
    nombre: "Marco Origen",
    version: "1.0",
    vigencia: null,
    estado: "vigente",
    principios: [
      {
        id: "pr_1",
        texto: "Principio respaldado",
        origen: "documento",
        estado: "contrastado_con_fuente",
        citas: [{ fuenteId: "fuente_1", pagina: 5 }]
      }
    ],
    afirmaciones: [],
    finalizado: false,
    origenCopia: null
  });
  const r = fusionarDocumentoDesdeRespaldo(actual, origen, { nivel: "macro", id: "marco_origen" });
  assert(r.ok, "importación de marco con colisión de fuenteId válida");
  if (!r.ok) return;
  assert(r.estado.proyecto.fuentesCurriculares.length === 2, "conserva ambas fuentes sin sobrescribir");
  const marcoImp = r.estado.proyecto.marcos.find((m) => m.id === r.nuevoId);
  const fuenteApuntada = r.estado.proyecto.fuentesCurriculares.find(
    (f) => f.id === marcoImp?.principios[0]?.citas[0]?.fuenteId
  );
  assert(fuenteApuntada?.titulo === "Modelo Origen Real", "la cita apunta a la fuente remapeada correcta");
  assert(esEstadoGuardadoV3(r.estado), "estado V3 válido");
});

prueba("serializarRespaldo limpia borradores vacíos sin documento", () => {
  const estado = estadoValido();
  estado.conversaciones["macro:sin-documento"] = {
    scopeId: "macro:sin-documento",
    modulo: "macro",
    documentoId: null,
    mensajes: [],
    sugerencias: ["Sugerencia"],
    intencion: "entender",
    seccionActiva: null,
    crudo: ""
  };
  const r = parsearRespaldo(serializarRespaldo(estado));
  assert(r.ok, "respaldo limpio sigue siendo válido");
  if (!r.ok) return;
  assert(
    r.estado.conversaciones["macro:sin-documento"] === undefined,
    "omite scopes vacíos sin documento al serializar"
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
