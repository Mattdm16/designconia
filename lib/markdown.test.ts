/**
 * Suite autónoma para exportación a Markdown de Micro, Macro y Meso.
 * Uso: node lib/markdown.test.ts
 */

import { normalizarMarco } from "./macro.ts";
import { marcoAMarkdown, microcurriculoAMarkdown, programaAMarkdown } from "./markdown.ts";
import { normalizarPrograma } from "./meso.ts";
import { POR_DEFINIR, normalizarMicrocurriculo } from "./schema.ts";

type Caso = { nombre: string; fn: () => void };
const casos: Caso[] = [];

function prueba(nombre: string, fn: () => void) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

prueba("microcurriculoAMarkdown incluye las 8 secciones y escapa tablas", () => {
  const m = normalizarMicrocurriculo({
    folio: "MC-MD-1",
    ident: {
      asignatura: "Estructuras de Datos",
      codigo: "ED-201",
      programa: "Ingeniería de Sistemas",
      creditos: 3,
      horas: { teoricas: 32, practicas: 16, independientes: 48 },
      prerrequisitos: ["Programación I"],
      semestre: "Tercero"
    },
    justificacion: "Fundamenta la elección de estructuras eficientes según el problema.",
    objetivos: { generales: ["Analizar estructuras"], especificas: ["Implementar árboles"] },
    contenido: {
      unidades: [
        {
          numero: 1,
          titulo: "Listas y árboles",
          resultadosAprendizaje: [{ id: "ra_abc123", texto: "Implementa listas enlazadas" }],
          temas: [{ nombre: "Pilas", subtemas: ["Uso con arreglos"] }]
        }
      ]
    },
    evaluacion: {
      cortes: [
        {
          nombre: "Parcial 1",
          porcentaje: 100,
          actividades: [
            {
              nombre: "Taller | Grafos",
              instrumento: "Rúbrica",
              mideIds: ["ra_abc123"],
              herramientas: ["GitHub"]
            }
          ]
        }
      ]
    },
    bibliografia: {
      obligatorias: [{ autor: "Cormen", titulo: "Algoritmos.", dato: "MIT Press", anio: "2022", confirmada: false }],
      complementarias: [],
      recursos: ["GitHub"]
    }
  });
  const md = microcurriculoAMarkdown(m);
  assert(md.includes("# Estructuras de Datos"), "encabezado con asignatura");
  assert(md.includes("Taller \\| Grafos"), "escapa pipe en tabla Markdown");
  assert(md.includes("_(sugerencia sin confirmar)_"), "señala referencias sin confirmar");
  assert(md.includes("Implementa listas enlazadas"), "resuelve RA medido por id");
});

prueba("marcoAMarkdown y macroAMarkdown exponen principios, orientaciones y citas", () => {
  const marco = normalizarMarco({
    nombre: "Modelo Académico",
    version: "2026",
    emisor: "Rectoría",
    principios: [
      {
        texto: "El aprendizaje es activo.",
        origen: "documento",
        estado: "contrastado_con_fuente",
        citas: [{ fuenteId: "f1", localizador: "Art. 4", pagina: 8 }]
      }
    ],
    orientaciones: [{ texto: "Declarar RA medibles.", origen: "docente", estado: "confirmado_por_docente", citas: [] }]
  });
  const md = marcoAMarkdown(marco, [{ id: "f1", titulo: "Estatuto General", tipo: "lineamiento" }]);
  assert(md.includes("# Modelo Académico"), "título de marco");
  assert(md.includes("Estatuto General · Art. 4 · p. 8"), "cita formateada");
});

prueba("programaAMarkdown formatea perfiles, resultados y advertencia cuando está incompleto", () => {
  const prog = normalizarPrograma({
    nombre: "Licenciatura en Matemáticas",
    codigo: "MAT-01",
    perfilIngreso: [{ texto: "Bases en álgebra.", origen: "docente", estado: "confirmado_por_docente", citas: [] }],
    resultadosPrograma: [{ texto: "Modela fenómenos.", origen: "sugerencia_IA", estado: "sin_confirmar", citas: [] }]
  });
  const md = programaAMarkdown(prog, {
    marcoNombre: "Modelo",
    principiosPorResultado: {},
    rasPorResultado: {},
    asignaturas: [],
    fuentes: []
  });
  assert(md.includes("# Licenciatura en Matemáticas"), "título de programa");
  assert(md.includes(POR_DEFINIR), "marca egreso vacío como por definir");
  assert(md.includes("Modela fenómenos."), "incluye resultado");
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
