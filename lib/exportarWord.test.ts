/**
 * Suite autónoma para exportación a Word (.doc HTML compatible).
 * Uso: node lib/exportarWord.test.ts
 */

import { brandKitPorDefecto } from "./diseno.ts";
import { configFormalPorDefecto, construirDocumentoFormal, identidadInstitucionalPorDefecto } from "./documentoFormal.ts";
import { documentoFormalAWordHtml } from "./exportarWord.ts";
import { normalizarMarco } from "./macro.ts";
import { normalizarMicrocurriculo } from "./schema.ts";
import type { ProyectoCurricular } from "./proyecto.ts";

type Caso = { nombre: string; fn: () => void };
const casos: Caso[] = [];

function prueba(nombre: string, fn: () => void) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

prueba("documentoFormalAWordHtml serializa metadatos, tablas, firmas y escapa HTML", () => {
  const proyecto: ProyectoCurricular = {
    id: "proy_word",
    nombre: "Proyecto Word",
    marcos: [
      normalizarMarco({
        id: "macro_1",
        nombre: "Modelo <Institucional>",
        emisor: "Rectoría",
        version: "2026",
        principios: [{ texto: "Principio A & B", origen: "docente", estado: "confirmado_por_docente", citas: [] }],
        orientaciones: []
      })
    ],
    programas: [],
    asignaturas: [
      {
        id: "asig_1",
        programaId: null,
        finalizado: false,
        origenCopia: null,
        microcurriculo: normalizarMicrocurriculo({
          folio: "MC-W-1",
          ident: { asignatura: "Cálculo I <Avanzado>", codigo: "CAL-101", programa: "Ingeniería", creditos: 4, horas: { teoricas: 48, practicas: 16, independientes: 64 }, prerrequisitos: ["Álgebra"], semestre: "1" },
          justificacion: "Desarrolla el pensamiento variacional en ingeniería.",
          objetivos: { generales: ["Modelar cambio"], especificas: ["Derivar funciones"] }
        })
      }
    ],
    fuentesCurriculares: [],
    vinculosProgramaMarco: [],
    alineaciones: [],
    brandKits: [brandKitPorDefecto()],
    disenos: []
  };

  const identidad = { ...identidadInstitucionalPorDefecto(), institucion: "Universidad Central", facultad: "Ingeniería" };
  const cfgBase = configFormalPorDefecto("micro", "asig_1", proyecto, identidad);
  const cfg = {
    ...cfgBase,
    secciones: { ...cfgBase.secciones, leyendaPie: true },
    leyendaPie: "Copia controlada <2026>"
  };
  const doc = construirDocumentoFormal(proyecto, "micro", "asig_1", brandKitPorDefecto(), cfg, identidad);
  const html = documentoFormalAWordHtml(doc);

  assert(html.includes("xmlns:w=\"urn:schemas-microsoft-com:office:word\""), "declara espacio de nombres Word");
  assert(html.includes("Universidad Central"), "incluye institución");
  assert(html.includes("Cálculo I &lt;Avanzado&gt;"), "escapa signos HTML peligrosos");
  assert(html.includes("Copia controlada &lt;2026&gt;"), "incluye y escapa pie");
  assert(html.includes("firmas-tabla"), "incluye cuadro de firmas");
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
