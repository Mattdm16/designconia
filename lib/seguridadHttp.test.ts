/**
 * Suite autónoma para utilidades HTTP de seguridad (origen, tasa y JSON acotado).
 * Uso: node lib/seguridadHttp.test.ts
 */

import { esMismoOrigen, leerJsonAcotado, permitirPorTasa } from "./seguridadHttp.ts";

type Caso = { nombre: string; fn: () => void | Promise<void> };
const casos: Caso[] = [];

function prueba(nombre: string, fn: Caso["fn"]) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

prueba("esMismoOrigen valida origen coincidente y bloquea origen cruzado", () => {
  const sinOrigen = new Request("http://localhost:3000/api/chat", { method: "POST" });
  assert(esMismoOrigen(sinOrigen), "sin Origin se permite");

  const mismo = new Request("http://localhost:3000/api/chat", {
    method: "POST",
    headers: { host: "localhost:3000", origin: "http://localhost:3000" }
  });
  assert(esMismoOrigen(mismo), "mismo host permitido");

  const cruzado = new Request("http://localhost:3000/api/chat", {
    method: "POST",
    headers: { host: "localhost:3000", origin: "https://evil.example" }
  });
  assert(!esMismoOrigen(cruzado), "origen cruzado bloqueado");
});

prueba("permitirPorTasa bloquea al superar el máximo en la ventana", () => {
  const clave = `test-${Date.now()}`;
  assert(permitirPorTasa("test", clave, 2, 10_000), "1a permitida");
  assert(permitirPorTasa("test", clave, 2, 10_000), "2a permitida");
  assert(!permitirPorTasa("test", clave, 2, 10_000), "3a bloqueada");
});

prueba("permitirPorTasa acota el almacén bajo ráfagas de claves distintas", () => {
  for (let i = 0; i < 5100; i++) {
    permitirPorTasa("flood", `ip-${i}`, 5, 60_000);
  }
  const store = (globalThis as unknown as { __designconiaTasa?: Map<string, unknown> }).__designconiaTasa;
  assert(Boolean(store) && store!.size <= 5000, `tamaño acotado (obtenido ${store?.size ?? 0})`);
});

prueba("leerJsonAcotado acepta JSON válido y rechaza exceso en streaming", async () => {
  const okReq = new Request("http://localhost/api/chat", {
    method: "POST",
    body: JSON.stringify({ hola: "mundo" })
  });
  const ok = await leerJsonAcotado(okReq, 1024);
  assert(ok.ok && (ok.datos as { hola: string }).hola === "mundo", "JSON pequeño aceptado");

  const grandeReq = new Request("http://localhost/api/chat", {
    method: "POST",
    body: JSON.stringify({ texto: "a".repeat(500) })
  });
  const rechazada = await leerJsonAcotado(grandeReq, 100);
  assert(!rechazada.ok && rechazada.status === 413, "cuerpo por encima del tope da 413");
});

async function ejecutar() {
  let fallos = 0;
  for (const caso of casos) {
    try {
      await caso.fn();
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
}

void ejecutar();
