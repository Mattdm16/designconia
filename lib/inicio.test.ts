/**
 * Suite para el enrutador de inicio (parseo + heurística de cambio de nivel).
 * Uso: node lib/inicio.test.ts
 */

import {
  documentoPdfDifiereDelActual,
  mencionaOtroNivel,
  nivelPedidoEnTexto,
  parsearRespuestaInicio,
  pideNuevoDocumento
} from "./inicio.ts";

let total = 0;
let fallos = 0;

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

function igual(actual: unknown, esperado: unknown, mensaje: string) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(esperado);
  assert(a === e, `${mensaje}\nEsperado: ${e}\nRecibido: ${a}`);
}

function caso(nombre: string, fn: () => void) {
  total++;
  try {
    fn();
    console.log(`✓ ${nombre}`);
  } catch (error) {
    fallos++;
    console.error(`✗ ${nombre}`);
    console.error(error instanceof Error ? error.message : String(error));
  }
}

caso("clasifica un destino claro", () => {
  const r = parsearRespuestaInicio(
    JSON.stringify({ mensaje: "Vamos con el programa.", destino: "meso", sugerencias: ["a", "b"] })
  );
  assert(r.ok, "ok");
  if (!r.ok) return;
  igual(r.destino, "meso", "destino");
  igual(r.mensaje, "Vamos con el programa.", "mensaje");
  igual(r.sugerencias, ["a", "b"], "sugerencias");
});

caso("un destino desconocido cae a aclarar en vez de cambiar de nivel", () => {
  const r = parsearRespuestaInicio(JSON.stringify({ mensaje: "Mmm.", destino: "doctorado" }));
  assert(r.ok, "sigue ok");
  if (!r.ok) return;
  igual(r.destino, "aclarar", "aclarar por defecto");
});

caso("una respuesta vacía o rota da motivo legible", () => {
  const vacia = parsearRespuestaInicio("   ", { fin: "length" });
  assert(!vacia.ok, "vacía falla");
  const rota = parsearRespuestaInicio('{"mensaje":', {});
  assert(!rota.ok, "rota falla");
});

caso("la heurística solo dispara con verbo de cambio + otro nivel", () => {
  igual(mencionaOtroNivel("mejor cambiemos al programa", "micro"), "meso", "cambio explícito");
  igual(mencionaOtroNivel("el programa de la asignatura", "micro"), null, "sin verbo no dispara");
  igual(mencionaOtroNivel("sigamos con la asignatura", "micro"), null, "mismo nivel no dispara");
  igual(mencionaOtroNivel("quiero empezar el marco desde cero", "meso"), "macro", "empezar otro nivel");
  igual(mencionaOtroNivel("", "micro"), null, "vacío no dispara");
});

caso("pideNuevoDocumento detecta arranques sin confundir ediciones", () => {
  assert(pideNuevoDocumento("quiero otro programa"), "otro programa");
  assert(pideNuevoDocumento("quiero hacer otro documento de Física"), "otro documento");
  assert(pideNuevoDocumento("crea un nuevo microcurrículo de Cálculo"), "nuevo microcurrículo");
  assert(pideNuevoDocumento("empecemos un marco nuevo"), "empezar marco");
  assert(pideNuevoDocumento("crear una asignatura desde cero"), "crear asignatura");
  assert(pideNuevoDocumento("quiero que me hagas el micro de esta materia"), "hagas el micro de esta materia");
  assert(!pideNuevoDocumento("corrige la justificación"), "editar no es nuevo");
  assert(!pideNuevoDocumento("genera la secuencia didáctica de la unidad 1"), "generar sección no es nuevo");
  assert(!pideNuevoDocumento(""), "vacío no es nuevo");
  igual(nivelPedidoEnTexto("quiero un nuevo microcurrículo de Física"), "micro", "detecta microcurrículo");
  igual(nivelPedidoEnTexto("quiero otro documento de Física"), null, "genérico sin nivel");
});

caso("documentoPdfDifiereDelActual detecta cuando el PDF pertenece a otra asignatura", () => {
  const pdf = [
    {
      titulo: "syllabus-prueba-ciencia-datos-2026",
      extractos: ["(p. 1) Nombre de la asignatura: Ciencia de Datos Aplicada. Código: CDS-304."]
    }
  ];
  assert(
    documentoPdfDifiereDelActual("Administración", pdf, "quiero que me hagas el micro de esta materia"),
    "Administración difiere de Ciencia de Datos"
  );
  assert(
    !documentoPdfDifiereDelActual("Ciencia de Datos Aplicada", pdf, "extrae evaluación"),
    "coincide con el documento abierto"
  );
  assert(
    !documentoPdfDifiereDelActual("Administración", pdf, "añade esto a Administración"),
    "el mensaje nombra explícitamente el documento actual"
  );
  assert(!documentoPdfDifiereDelActual("[por definir]", pdf, "extrae todo"), "borrador sin título real no dispara");
});

if (fallos > 0) {
  console.error(`\n${fallos}/${total} prueba(s) fallaron.`);
  process.exitCode = 1;
} else {
  console.log(`\n${total} pruebas pasaron.`);
}
