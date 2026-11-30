/**
 * DesignConia — registro de proveedores de IA compatibles y validación SSRF.
 *
 * Permite usar DeepSeek, OpenAI, Anthropic (Claude), Google Gemini, Groq,
 * OpenRouter o cualquier endpoint compatible con OpenAI. Mantiene 100% de
 * compatibilidad con la configuración clásica (`DEEPSEEK_API_KEY`, etc.).
 */

import { normalizarClave } from "./errores.ts";

export type ProveedorIAId =
  | "deepseek"
  | "openai"
  | "anthropic"
  | "gemini"
  | "groq"
  | "openrouter"
  | "custom";

export type ProtocoloIA = "openai" | "anthropic";

export type DefinicionProveedorIA = {
  id: ProveedorIAId;
  nombre: string;
  protocolo: ProtocoloIA;
  baseUrl: string;
  modeloPorDefecto: string;
  modelosSugeridos: readonly string[];
  placeholderClave: string;
  ayudaClave: string;
  requiereUrlPersonalizada?: boolean;
};

export const PROVEEDORES_IA: readonly DefinicionProveedorIA[] = [
  {
    id: "deepseek",
    nombre: "DeepSeek",
    protocolo: "openai",
    baseUrl: "https://api.deepseek.com",
    modeloPorDefecto: "deepseek-chat",
    modelosSugeridos: ["deepseek-chat", "deepseek-reasoner"],
    placeholderClave: "sk-…",
    ayudaClave: "platform.deepseek.com"
  },
  {
    id: "openai",
    nombre: "OpenAI (GPT)",
    protocolo: "openai",
    baseUrl: "https://api.openai.com/v1",
    modeloPorDefecto: "gpt-4o-mini",
    modelosSugeridos: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o", "gpt-4.1", "gpt-5-mini"],
    placeholderClave: "sk-proj-…",
    ayudaClave: "platform.openai.com"
  },
  {
    id: "anthropic",
    nombre: "Anthropic (Claude)",
    protocolo: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    modeloPorDefecto: "claude-sonnet-4-20250514",
    modelosSugeridos: ["claude-sonnet-4-20250514", "claude-3-7-sonnet-latest", "claude-3-5-haiku-latest"],
    placeholderClave: "sk-ant-…",
    ayudaClave: "console.anthropic.com"
  },
  {
    id: "gemini",
    nombre: "Google Gemini",
    protocolo: "openai",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    modeloPorDefecto: "gemini-2.5-flash",
    modelosSugeridos: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
    placeholderClave: "AIza…",
    ayudaClave: "aistudio.google.com"
  },
  {
    id: "groq",
    nombre: "Groq",
    protocolo: "openai",
    baseUrl: "https://api.groq.com/openai/v1",
    modeloPorDefecto: "llama-3.3-70b-versatile",
    modelosSugeridos: ["llama-3.3-70b-versatile", "openai/gpt-oss-120b"],
    placeholderClave: "gsk_…",
    ayudaClave: "console.groq.com"
  },
  {
    id: "openrouter",
    nombre: "OpenRouter",
    protocolo: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    modeloPorDefecto: "deepseek/deepseek-chat",
    modelosSugeridos: [
      "deepseek/deepseek-chat",
      "openai/gpt-4o-mini",
      "google/gemini-2.5-flash",
      "anthropic/claude-sonnet-4"
    ],
    placeholderClave: "sk-or-v1-…",
    ayudaClave: "openrouter.ai"
  },
  {
    id: "custom",
    nombre: "Otra API compatible con OpenAI",
    protocolo: "openai",
    baseUrl: "",
    modeloPorDefecto: "",
    modelosSugeridos: [],
    placeholderClave: "sk-… o token",
    ayudaClave: "Endpoint compatible con /chat/completions",
    requiereUrlPersonalizada: true
  }
];

const MAPA_PROVEEDORES = new Map<ProveedorIAId, DefinicionProveedorIA>(
  PROVEEDORES_IA.map((p) => [p.id, p])
);

export function obtenerProveedorIA(id: unknown): DefinicionProveedorIA | null {
  if (typeof id !== "string") return null;
  const limpio = id.trim().toLowerCase() as ProveedorIAId;
  return MAPA_PROVEEDORES.get(limpio) ?? null;
}

/** Infiere el proveedor por el prefijo típico de la clave cuando no se indicó uno explícito. */
export function inferirProveedorPorClave(clave: string): ProveedorIAId | null {
  const c = clave.trim();
  if (!c) return null;
  if (c.startsWith("sk-ant-")) return "anthropic";
  if (c.startsWith("AIza")) return "gemini";
  if (c.startsWith("gsk_")) return "groq";
  if (c.startsWith("sk-or-")) return "openrouter";
  return null;
}

/** Limpia un identificador de modelo ingresado por el usuario o por entorno. */
export function normalizarModeloIA(v: unknown): string {
  if (typeof v !== "string") return "";
  const limpio = v.trim();
  if (!limpio || limpio.length > 160 || !/^[\w./:@-]+$/.test(limpio)) return "";
  return limpio;
}

function esIpv4PrivadaOReservada(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const [a, b, c, d] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  if ([a, b, c, d].some((n) => n > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function esHostLocalOInterno(hostname: string, permitirLocal: boolean): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (h === "localhost" || h === "127.0.0.1" || h === "::1") {
    return !permitirLocal;
  }
  if (
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".localhost") ||
    h === "metadata.google.internal"
  ) {
    return true;
  }
  if (h.includes(":")) {
    // Bloquea IPv6 privadas/link-local/unspecified (::, ::1, fc00::/7, fe80::/10, ::ffff:...)
    const bajo = h.toLowerCase();
    if (bajo === "::" || bajo === "::1" || bajo.startsWith("fc") || bajo.startsWith("fd") || bajo.startsWith("fe80") || bajo.includes("::ffff:")) {
      return true;
    }
  }
  // Rechaza notaciones numéricas u octales/hex de IPv4 (p. ej. 2130706433, 0x7f.0.0.1)
  if (/^\d+$/.test(h) || /^0x/i.test(h) || /^0\d+\./.test(h)) return true;
  return esIpv4PrivadaOReservada(h);
}

/**
 * Valida y normaliza una URL base personalizada evitando SSRF.
 * En producción solo admite `https://` hacia hosts públicos (sin query ni credenciales).
 * En desarrollo permite `http://localhost` / `http://127.0.0.1` para Ollama o LM Studio.
 */
export function validarUrlBaseIA(
  raw: unknown,
  opciones?: { permitirHttpLocal?: boolean }
): { ok: true; url: string } | { ok: false; motivo: string } {
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: false, motivo: "Falta la URL base del proveedor." };
  }
  const limpia = raw.trim();
  if (limpia.length > 300) {
    return { ok: false, motivo: "La URL base es demasiado larga." };
  }
  let parsed: URL;
  try {
    parsed = new URL(limpia);
  } catch {
    return { ok: false, motivo: "La URL base no tiene un formato válido (usa https://…)." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, motivo: "La URL base no debe incluir credenciales." };
  }
  if (parsed.search || parsed.hash) {
    return { ok: false, motivo: "La URL base no debe incluir parámetros ni fragmentos." };
  }
  const permitirLocal = Boolean(opciones?.permitirHttpLocal);
  const host = parsed.hostname.toLowerCase();
  const esLoopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
  if (parsed.protocol === "http:") {
    if (!(permitirLocal && esLoopback)) {
      return { ok: false, motivo: "La URL base personalizada debe usar HTTPS." };
    }
  } else if (parsed.protocol !== "https:") {
    return { ok: false, motivo: "La URL base debe comenzar con https://." };
  }
  if (esHostLocalOInterno(parsed.hostname, permitirLocal)) {
    return { ok: false, motivo: "La URL base apunta a una dirección local o reservada no permitida." };
  }
  const camino = parsed.pathname.replace(/\/+$/, "");
  return { ok: true, url: `${parsed.origin}${camino}` };
}

export type ConfigIAServidorResuelta = {
  ok: true;
  proveedorId: ProveedorIAId;
  proveedorNombre: string;
  protocolo: ProtocoloIA;
  baseUrl: string;
  modelo: string;
  clave: string;
  esPropia: boolean;
  esPersonalizada: boolean;
} | {
  ok: false;
  code: "sin_clave" | "config_invalida";
  status: number;
  mensaje: string;
};

/**
 * Resuelve proveedor, URL base, modelo y clave para `/api/chat` y `/api/salud`.
 * Prioriza las cabeceras BYOK del usuario (`x-clave-ia`, `x-proveedor-ia`,
 * `x-modelo-ia`, `x-url-ia`) y cae de forma compatible a las variables de entorno.
 */
export function resolverConfiguracionIA(params: {
  claveCabecera?: string | null;
  proveedorCabecera?: string | null;
  modeloCabecera?: string | null;
  urlCabecera?: string | null;
  env?: Record<string, string | undefined>;
  defaultBaseUrl: string;
  defaultModel: string;
}): ConfigIAServidorResuelta {
  const env = params.env ?? {};
  const esProd = env.NODE_ENV === "production";

  const clavePropia = normalizarClave(params.claveCabecera ?? undefined);
  const claveServidor =
    normalizarClave(env.AI_API_KEY) || normalizarClave(env.DEEPSEEK_API_KEY);

  const esPropia = Boolean(clavePropia);
  const clave = clavePropia || claveServidor;
  if (!clave) {
    const mensaje = esProd
      ? "Falta configurar una clave de IA. Abre Proyecto › Configuración → Clave IA, elige tu proveedor y pega tu API key."
      : "Falta la clave de IA. Añade tu clave en Proyecto › Configuración → Clave IA o configura AI_API_KEY / DEEPSEEK_API_KEY en .env.local.";
    return { ok: false, code: "sin_clave", status: 503, mensaje };
  }

  const provCab = obtenerProveedorIA(params.proveedorCabecera);
  const provEnv = obtenerProveedorIA(env.AI_PROVIDER);
  const provInferido = esPropia ? obtenerProveedorIA(inferirProveedorPorClave(clave)) : null;
  const modeloCab = normalizarModeloIA(params.modeloCabecera);

  if (esPropia && provCab) {
    if (provCab.id === "custom") {
      const valUrl = validarUrlBaseIA(params.urlCabecera, { permitirHttpLocal: !esProd });
      if (!valUrl.ok) {
        return { ok: false, code: "config_invalida", status: 400, mensaje: valUrl.motivo };
      }
      if (!modeloCab) {
        return {
          ok: false,
          code: "config_invalida",
          status: 400,
          mensaje: "Indica el identificador del modelo para la API personalizada."
        };
      }
      return {
        ok: true,
        proveedorId: "custom",
        proveedorNombre: "API personalizada",
        protocolo: "openai",
        baseUrl: valUrl.url,
        modelo: modeloCab,
        clave,
        esPropia: true,
        esPersonalizada: true
      };
    }

    return {
      ok: true,
      proveedorId: provCab.id,
      proveedorNombre: provCab.nombre,
      protocolo: provCab.protocolo,
      baseUrl: provCab.baseUrl,
      modelo: modeloCab || provCab.modeloPorDefecto,
      clave,
      esPropia: true,
      esPersonalizada: false
    };
  }

  // Si el usuario mandó una clave propia pero sin cabecera de proveedor (compatibilidad)
  if (esPropia && provInferido) {
    return {
      ok: true,
      proveedorId: provInferido.id,
      proveedorNombre: provInferido.nombre,
      protocolo: provInferido.protocolo,
      baseUrl: provInferido.baseUrl,
      modelo: modeloCab || provInferido.modeloPorDefecto,
      clave,
      esPropia: true,
      esPersonalizada: false
    };
  }

  // Configuración del servidor (o clave BYOK genérica `sk-...` sin selector de proveedor)
  const baseEnv = (env.AI_BASE_URL?.trim() || env.DEEPSEEK_BASE_URL?.trim() || "").replace(/\/+$/, "");
  const modelEnv = normalizarModeloIA(env.AI_MODEL) || normalizarModeloIA(env.DEEPSEEK_MODEL);
  const provBase = provEnv ?? MAPA_PROVEEDORES.get("deepseek")!;

  const baseUrl =
    baseEnv ||
    (esPropia && !params.proveedorCabecera ? provBase.baseUrl : params.defaultBaseUrl.replace(/\/+$/, ""));
  const modelo =
    modeloCab ||
    modelEnv ||
    (esPropia && !baseEnv ? provBase.modeloPorDefecto : params.defaultModel);

  const nombre =
    provEnv?.nombre ??
    (baseUrl.includes("api.openai.com")
      ? "OpenAI (GPT)"
      : baseUrl.includes("anthropic.com")
        ? "Anthropic (Claude)"
        : baseUrl.includes("generativelanguage.googleapis.com")
          ? "Google Gemini"
          : baseUrl.includes("groq.com")
            ? "Groq"
            : baseUrl.includes("openrouter.ai")
              ? "OpenRouter"
              : "DeepSeek");

  const protocolo: ProtocoloIA =
    provEnv?.protocolo ?? (baseUrl.includes("anthropic.com") ? "anthropic" : "openai");

  return {
    ok: true,
    proveedorId: provEnv?.id ?? (protocolo === "anthropic" ? "anthropic" : "deepseek"),
    proveedorNombre: nombre,
    protocolo,
    baseUrl,
    modelo,
    clave,
    esPropia,
    esPersonalizada: Boolean(baseEnv && !provEnv)
  };
}
