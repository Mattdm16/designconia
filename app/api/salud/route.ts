import { NextResponse } from "next/server";

import { resolverClaveIA } from "@/lib/clave";
import { normalizarClave, textoLegible } from "@/lib/errores";
import { BASE_URL_POR_DEFECTO, MODELO_POR_DEFECTO } from "@/lib/prompt";
import { esMismoOrigen, ipCliente, permitirPorTasa } from "@/lib/seguridadHttp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type EstadoConexion = "sin_clave" | "ok" | "clave_invalida" | "sin_saldo" | "red" | "proveedor";

type CuerpoSalud = {
  conexion: EstadoConexion;
  /** Si el asistente debería intentar generar. */
  ia: boolean;
  modelo: string;
  mensaje: string;
};

/** El resultado se recuerda unos segundos: el cliente consulta al montar. */
const VIGENCIA_MS = 30_000;
let cache: { en: number; cuerpo: CuerpoSalud } | null = null;

/**
 * Comprueba la clave contra DeepSeek con una llamada barata (listar modelos).
 * No genera nada ni consume tokens: es un GET que solo exige autenticación.
 *
 * Vale la pena el viaje: sin esto, una clave rechazada solo se descubre al
 * enviar el primer mensaje, que es justo cuando el docente está trabajando.
 */
async function comprobar(clave: string, modelo: string, esPropia = false): Promise<CuerpoSalud> {
  const base = (process.env.DEEPSEEK_BASE_URL?.trim() || BASE_URL_POR_DEFECTO).replace(/\/+$/, "");
  const esProd = process.env.NODE_ENV === "production";

  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 10_000);

  try {
    const res = await fetch(`${base}/models`, {
      headers: { Authorization: `Bearer ${clave}` },
      signal: control.signal,
      cache: "no-store"
    });

    if (res.ok) {
      return { conexion: "ok", ia: true, modelo, mensaje: `Clave válida. Asistente conectado · ${modelo}.` };
    }

    const detalle = esProd ? "" : textoLegible(await res.text());
    const cola = detalle ? ` Detalle del proveedor: ${detalle}` : "";

    if (res.status === 401 || res.status === 403) {
      const dondeRevisar = esPropia
        ? "Revísala en «Clave IA»."
        : esProd
          ? "Contacta con quien administra este despliegue."
          : "Revisa DEEPSEEK_API_KEY en .env.local y reinicia el servidor.";
      return {
        conexion: "clave_invalida",
        ia: false,
        modelo,
        mensaje: `DeepSeek rechazó la clave (${res.status}). ${dondeRevisar}${cola}`
      };
    }
    if (res.status === 402) {
      return {
        conexion: "sin_saldo",
        ia: false,
        modelo,
        mensaje: `La cuenta no tiene saldo disponible (402). Recarga crédito en DeepSeek.${cola}`
      };
    }
    return {
      conexion: "proveedor",
      ia: true,
      modelo,
      mensaje: `DeepSeek respondió ${res.status} al comprobar la clave. El asistente puede intentar generar igualmente.${cola}`
    };
  } catch (e) {
    const esTimeout = e instanceof Error && e.name === "AbortError";
    return {
      conexion: "red",
      ia: true,
      modelo,
      mensaje: esTimeout
        ? "DeepSeek no respondió en 10 segundos al comprobar la clave. Puede ser tu conexión."
        : "No se pudo contactar a DeepSeek para comprobar la clave. Puede ser tu conexión o un bloqueo de red."
    };
  } finally {
    clearTimeout(reloj);
  }
}

const CABECERAS_SIN_CACHE = { "Cache-Control": "no-store" } as const;

export async function GET(req: Request) {
  if (!permitirPorTasa("salud_get", ipCliente(req), 60, 60_000)) {
    return NextResponse.json(
      {
        conexion: "proveedor",
        ia: false,
        modelo: MODELO_POR_DEFECTO,
        mensaje: "Demasiadas comprobaciones seguidas. Espera un minuto."
      },
      { status: 429, headers: CABECERAS_SIN_CACHE }
    );
  }
  const clave = normalizarClave(process.env.DEEPSEEK_API_KEY);
  const modelo = process.env.DEEPSEEK_MODEL?.trim() || MODELO_POR_DEFECTO;

  if (!clave) {
    const sinClaveMsg =
      process.env.NODE_ENV === "production"
        ? "El asistente no tiene una clave configurada en el servidor. Añade tu clave propia en «Clave IA»."
        : "Falta DEEPSEEK_API_KEY. Añade tu clave en «Clave IA» o a .env.local y reinicia el servidor para conversar con la IA.";
    return NextResponse.json<CuerpoSalud>(
      {
        conexion: "sin_clave",
        ia: false,
        modelo,
        mensaje: sinClaveMsg
      },
      { headers: CABECERAS_SIN_CACHE }
    );
  }

  const ahora = Date.now();
  if (cache && ahora - cache.en < VIGENCIA_MS) {
    return NextResponse.json(cache.cuerpo, { headers: CABECERAS_SIN_CACHE });
  }

  const cuerpo = await comprobar(clave, modelo, false);
  cache = { en: ahora, cuerpo };
  return NextResponse.json(cuerpo, { headers: CABECERAS_SIN_CACHE });
}

/**
 * Prueba una clave aportada por el docente por cabecera sin guardarla ni cachearla.
 */
export async function POST(req: Request) {
  if (!esMismoOrigen(req)) {
    return NextResponse.json(
      { conexion: "proveedor", ia: false, modelo: MODELO_POR_DEFECTO, mensaje: "Origen no permitido." },
      { status: 403, headers: CABECERAS_SIN_CACHE }
    );
  }
  if (!permitirPorTasa("salud", ipCliente(req), 20, 60_000)) {
    return NextResponse.json(
      { conexion: "proveedor", ia: false, modelo: MODELO_POR_DEFECTO, mensaje: "Demasiadas comprobaciones seguidas. Espera un minuto." },
      { status: 429, headers: CABECERAS_SIN_CACHE }
    );
  }
  const modelo = process.env.DEEPSEEK_MODEL?.trim() || MODELO_POR_DEFECTO;
  const { clave } = resolverClaveIA(req.headers.get("x-clave-ia"), null);
  if (!clave) {
    return NextResponse.json<CuerpoSalud>(
      {
        conexion: "sin_clave",
        ia: false,
        modelo,
        mensaje: "Escribe tu clave de DeepSeek para probarla."
      },
      { headers: CABECERAS_SIN_CACHE }
    );
  }
  return NextResponse.json<CuerpoSalud>(await comprobar(clave, modelo, true), {
    headers: CABECERAS_SIN_CACHE
  });
}
