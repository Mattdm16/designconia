/**
 * Suite autónoma para selección y validación de prerrequisitos por semestre.
 * Uso: node lib/micro/prerrequisitos.test.ts
 */

import {
  coincideConCandidata,
  etiquetaPrerrequisito,
  evaluarCandidataPrerrequisito,
  extraerNumeroSemestre,
  prerrequisitosIncompatibles,
  type CandidataPrerrequisito
} from "./prerrequisitos.ts";

type Caso = { nombre: string; fn: () => void };
const casos: Caso[] = [];

function prueba(nombre: string, fn: () => void) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

prueba("extraerNumeroSemestre interpreta números, ordinales y romanos", () => {
  assert(extraerNumeroSemestre("1") === 1, "número simple");
  assert(extraerNumeroSemestre("3°") === 3, "ordinal con símbolo");
  assert(extraerNumeroSemestre("5to semestre") === 5, "ordinal con palabra");
  assert(extraerNumeroSemestre("Tercer semestre") === 3, "ordinal textual");
  assert(extraerNumeroSemestre("IV") === 4, "romano");
  assert(extraerNumeroSemestre("[por definir]") === null, "por definir da null");
  assert(extraerNumeroSemestre("2026-1") === null, "periodo calendario no se confunde");
});

prueba("evaluarCandidataPrerrequisito permite solo semestres estrictamente anteriores", () => {
  const mat1: CandidataPrerrequisito = { id: "a1", nombre: "Cálculo I", codigo: "MAT-101", semestre: "1" };
  const mat3: CandidataPrerrequisito = { id: "a3", nombre: "Ecuaciones", codigo: "MAT-301", semestre: "3" };
  const mat4: CandidataPrerrequisito = { id: "a4", nombre: "Análisis", codigo: "MAT-401", semestre: "4°" };
  const sinSem: CandidataPrerrequisito = { id: "a0", nombre: "Taller", semestre: "[por definir]" };

  const ok = evaluarCandidataPrerrequisito("3er semestre", mat1, []);
  assert(ok.permitida && ok.compatiblePorSemestre && ok.etiqueta === "Cálculo I (MAT-101)", "sem 1 cabe en sem 3");

  const igual = evaluarCandidataPrerrequisito("3", mat3, []);
  assert(!igual.permitida && !igual.compatiblePorSemestre, "mismo semestre bloqueado");

  const posterior = evaluarCandidataPrerrequisito("3", mat4, []);
  assert(!posterior.permitida && !posterior.compatiblePorSemestre, "semestre posterior bloqueado");

  const sin = evaluarCandidataPrerrequisito("3", sinSem, []);
  assert(!sin.permitida && !sin.compatiblePorSemestre, "candidata sin semestre bloqueada");

  const sem1 = evaluarCandidataPrerrequisito("1", mat1, []);
  assert(!sem1.permitida && !sem1.compatiblePorSemestre, "semestre 1 no admite prerrequisitos");
});

prueba("etiquetaPrerrequisito y coincideConCandidata identifican duplicados", () => {
  const fisica: CandidataPrerrequisito = { id: "f1", nombre: "Física I", codigo: "FIS-101", semestre: "1" };
  assert(etiquetaPrerrequisito(fisica) === "Física I (FIS-101)", "formatea con código");
  assert(coincideConCandidata("Física I", fisica), "coincide por nombre sin tilde");
  assert(coincideConCandidata("Fisica I", fisica), "insensible a tildes");
  assert(coincideConCandidata("Física I (FIS-101)", fisica), "coincide con etiqueta completa");
});

prueba("prerrequisitosIncompatibles detecta conflictos tras cambiar semestre", () => {
  const candidatas: CandidataPrerrequisito[] = [
    { id: "c1", nombre: "Cálculo I", codigo: "MAT-101", semestre: "1" },
    { id: "c2", nombre: "Cálculo II", codigo: "MAT-201", semestre: "2" }
  ];
  const confSem2 = prerrequisitosIncompatibles("2", ["Cálculo I (MAT-101)", "Cálculo II (MAT-201)"], candidatas);
  assert(confSem2.length === 1 && confSem2[0] === "Cálculo II (MAT-201)", "Cálculo II choca en sem 2");

  const confSem1 = prerrequisitosIncompatibles("1", ["Cálculo I (MAT-101)", "Sin prerrequisitos"], candidatas);
  assert(confSem1.length === 1 && confSem1[0] === "Cálculo I (MAT-101)", "sem 1 solo admite Sin prerrequisitos");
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
