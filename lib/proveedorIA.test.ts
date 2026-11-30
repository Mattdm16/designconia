/**
 * Suite autónoma para el registro multi-proveedor de IA y validación SSRF.
 * Uso: node lib/proveedorIA.test.ts
 */

import {
  inferirProveedorPorClave,
  normalizarModeloIA,
  obtenerProveedorIA,
  resolverConfiguracionIA,
  validarUrlBaseIA
} from "./proveedorIA.ts";

type Caso = { nombre: string; fn: () => void };
const casos: Caso[] = [];

function prueba(nombre: string, fn: () => void) {
  casos.push({ nombre, fn });
}

function assert(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new Error(mensaje);
}

prueba("inferirProveedorPorClave reconoce prefijos estándar", () => {
  assert(inferirProveedorPorClave("sk-ant-api03-abc") === "anthropic", "detecta Anthropic");
  assert(inferirProveedorPorClave("AIzaSyDummyKey123") === "gemini", "detecta Gemini");
  assert(inferirProveedorPorClave("gsk_12345") === "groq", "detecta Groq");
  assert(inferirProveedorPorClave("sk-or-v1-abc") === "openrouter", "detecta OpenRouter");
  assert(inferirProveedorPorClave("sk-12345") === null, "sk- ambiguo no fuerza proveedor");
});

prueba("validarUrlBaseIA bloquea SSRF, HTTP en producción y credenciales", () => {
  assert(validarUrlBaseIA("https://api.ejemplo.edu/v1/", { permitirHttpLocal: false }).ok, "acepta HTTPS público y recorta barra");
  assert(!validarUrlBaseIA("http://api.ejemplo.edu/v1", { permitirHttpLocal: false }).ok, "rechaza HTTP público");
  assert(!validarUrlBaseIA("http://169.254.169.254/latest/meta-data", { permitirHttpLocal: true }).ok, "bloquea metadata IP");
  assert(!validarUrlBaseIA("https://10.0.0.5/v1", { permitirHttpLocal: true }).ok, "bloquea RFC1918");
  assert(!validarUrlBaseIA("https://192.168.1.10/v1", { permitirHttpLocal: true }).ok, "bloquea 192.168.x");
  assert(!validarUrlBaseIA("https://user:pass@api.ejemplo.com/v1", { permitirHttpLocal: false }).ok, "bloquea credenciales");
  assert(!validarUrlBaseIA("http://localhost:11434/v1", { permitirHttpLocal: false }).ok, "bloquea localhost en producción");
  assert(validarUrlBaseIA("http://localhost:11434/v1", { permitirHttpLocal: true }).ok, "permite Ollama localhost en desarrollo");
});

prueba("resolverConfiguracionIA soporta presets BYOK y mantiene fallback a DEEPSEEK_*", () => {
  const anthropic = resolverConfiguracionIA({
    claveCabecera: "sk-ant-123",
    proveedorCabecera: "anthropic",
    modeloCabecera: "claude-3-7-sonnet-latest",
    env: { NODE_ENV: "production", DEEPSEEK_API_KEY: "sk-srv" },
    defaultBaseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-flash"
  });
  assert(anthropic.ok, "resuelve anthropic");
  assert(anthropic.protocolo === "anthropic" && anthropic.esPropia, "usa protocolo nativo de Anthropic y clave propia");
  assert(anthropic.modelo === "claude-3-7-sonnet-latest", "conserva modelo elegido");

  const gemini = resolverConfiguracionIA({
    claveCabecera: "AIzaSyFakeKey",
    proveedorCabecera: "gemini",
    env: { NODE_ENV: "production" },
    defaultBaseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-flash"
  });
  assert(gemini.ok && gemini.baseUrl.includes("generativelanguage.googleapis.com"), "resuelve endpoint OpenAI de Gemini");

  const legacyEnv = resolverConfiguracionIA({
    env: {
      NODE_ENV: "development",
      DEEPSEEK_API_KEY: "sk-srv",
      DEEPSEEK_BASE_URL: "https://proxy.ejemplo.com",
      DEEPSEEK_MODEL: "deepseek-flash"
    },
    defaultBaseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-flash"
  });
  assert(legacyEnv.ok && !legacyEnv.esPropia && legacyEnv.modelo === "deepseek-flash", "preserva entorno clásico DEEPSEEK_*");
  assert(obtenerProveedorIA("openai")?.baseUrl === "https://api.openai.com/v1", "catálogo incluye OpenAI");
  assert(normalizarModeloIA("gpt-4o-mini\nmal") === "", "normalizarModeloIA rechaza saltos");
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
