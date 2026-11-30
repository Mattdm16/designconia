import { NextResponse } from "next/server";

import { textoLegible } from "@/lib/errores";
import { BASE_URL_POR_DEFECTO, MODELO_POR_DEFECTO } from "@/lib/prompt";
import { resolverConfiguracionIA, type ProveedorIAId } from "@/lib/proveedorIA";
import { esMismoOrigen, ipCliente, permitirPorTasa } from "@/lib/seguridadHttp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type EstadoConexion = "sin_clave" | "ok" | "clave_invalida" | "sin_saldo" | "red" | "proveedor";

type CuerpoSalud = {
  conexion: EstadoConexion;
  /** Si el asistente debería intentar generar. */
  ia: boolean;
  modelo: string;
  proveedor?: string;
  proveedorId?: ProveedorIAId;
  mensaje: string;
};

/** El resultado se recuerda unos segundos: el cliente consulta al montar. */
const VIGENCIA_MS = 30_000;
let cache: { en: number; cuerpo: CuerpoSalud } | null = null;

/**
 * Comprueba la clave contra el proveedor elegido con una llamada ligera de solo lectura.
 */
async function comprobar(params: {
  clave: string;
  modelo: string;
  baseUrl: string;
  proveedorId: ProveedorIAId;
  proveedorNombre: string;
  protocolo: "openai" | "anthropic";
  esPropia: boolean;
  esPersonalizada: boolean;
}): Promise<CuerpoSalud> {
  const esProd = process.env.NODE_ENV === "production";
  const nombre = params.proveedorNombre;
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 10_000);

  const urlPrueba =
    params.proveedorId === "openrouter"
      ? `${params.baseUrl}/auth/key`
      : `${params.baseUrl}/models`;

  const cabeceras: Record<string, string> =
    params.protocolo === "anthropic"
      ? {
          "x-api-key": params.clave,
          "anthropic-version": "2023-06-01"
        }
      : {
          Authorization: `Bearer ${params.clave}`
        };

  try {
    const res = await fetch(urlPrueba, {
      headers: cabeceras,
      signal: control.signal,
      cache: "no-store",
      redirect: params.esPersonalizada ? "error" : "follow"
    });

    if (res.ok) {
      return {
        conexion: "ok",
        ia: true,
        modelo: params.modelo,
        proveedor: nombre,
        proveedorId: params.proveedorId,
        mensaje: `Clave válida. Asistente conectado · ${nombre} (${params.modelo}).`
      };
    }

    const detalle = esProd ? "" : textoLegible(await res.text());
    const cola = detalle ? ` Detalle del proveedor: ${detalle}` : "";

    if (res.status === 401 || res.status === 403) {
      const dondeRevisar = params.esPropia
        ? "Revísala en «Clave IA»."
        : esProd
          ? "Contacta con quien administra este despliegue."
          : "Revisa la clave configurada en .env.local y reinicia el servidor.";
      return {
        conexion: "clave_invalida",
        ia: false,
        modelo: params.modelo,
        proveedor: nombre,
        proveedorId: params.proveedorId,
        mensaje: `${nombre} rechazó la clave (${res.status}). ${dondeRevisar}${cola}`
      };
    }
    if (res.status === 402) {
      return {
        conexion: "sin_saldo",
        ia: false,
        modelo: params.modelo,
        proveedor: nombre,
        proveedorId: params.proveedorId,
        mensaje: `La cuenta de ${nombre} no tiene saldo disponible (402). Recarga crédito o cambia de clave.${cola}`
      };
    }
    return {
      conexion: "proveedor",
      ia: true,
      modelo: params.modelo,
      proveedor: nombre,
      proveedorId: params.proveedorId,
      mensaje: `${nombre} respondió ${res.status} al comprobar la clave. El asistente puede intentar generar igualmente.${cola}`
    };
  } catch (e) {
    const esTimeout = e instanceof Error && e.name === "AbortError";
    return {
      conexion: "red",
      ia: true,
      modelo: params.modelo,
      proveedor: nombre,
      proveedorId: params.proveedorId,
      mensaje: esTimeout
        ? `${nombre} no respondió en 10 segundos al comprobar la clave. Puede ser tu conexión o la URL configurada.`
        : `No se pudo contactar a ${nombre} para comprobar la clave. Puede ser tu conexión, la URL o un bloqueo de red.`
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
        proveedor: "IA",
        mensaje: "Demasiadas comprobaciones seguidas. Espera un minuto."
      },
      { status: 429, headers: CABECERAS_SIN_CACHE }
    );
  }

  const cfg = resolverConfiguracionIA({
    env: process.env,
    defaultBaseUrl: BASE_URL_POR_DEFECTO,
    defaultModel: MODELO_POR_DEFECTO
  });

  if (!cfg.ok) {
    return NextResponse.json<CuerpoSalud>(
      {
        conexion: "sin_clave",
        ia: false,
        modelo: MODELO_POR_DEFECTO,
        proveedor: "IA",
        mensaje: cfg.mensaje
      },
      { headers: CABECERAS_SIN_CACHE }
    );
  }

  const ahora = Date.now();
  if (cache && ahora - cache.en < VIGENCIA_MS) {
    return NextResponse.json(cache.cuerpo, { headers: CABECERAS_SIN_CACHE });
  }

  const cuerpo = await comprobar({
    clave: cfg.clave,
    modelo: cfg.modelo,
    baseUrl: cfg.baseUrl,
    proveedorId: cfg.proveedorId,
    proveedorNombre: cfg.proveedorNombre,
    protocolo: cfg.protocolo,
    esPropia: false,
    esPersonalizada: cfg.esPersonalizada
  });
  cache = { en: ahora, cuerpo };
  return NextResponse.json(cuerpo, { headers: CABECERAS_SIN_CACHE });
}

/**
 * Prueba una configuración y clave aportada por el docente por cabeceras sin guardarla ni cachearla.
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

  const claveCabecera = req.headers.get("x-clave-ia");
  const cfg = resolverConfiguracionIA({
    claveCabecera,
    proveedorCabecera: req.headers.get("x-proveedor-ia"),
    modeloCabecera: req.headers.get("x-modelo-ia"),
    urlCabecera: req.headers.get("x-url-ia"),
    // POST prueba únicamente la clave enviada por el usuario, sin caer en la del servidor.
    env: { NODE_ENV: process.env.NODE_ENV },
    defaultBaseUrl: BASE_URL_POR_DEFECTO,
    defaultModel: MODELO_POR_DEFECTO
  });

  if (!cfg.ok) {
    return NextResponse.json<CuerpoSalud>(
      {
        conexion: cfg.code === "config_invalida" ? "proveedor" : "sin_clave",
        ia: false,
        modelo: MODELO_POR_DEFECTO,
        mensaje:
          cfg.code === "sin_clave"
            ? "Escribe tu clave de API para probarla."
            : cfg.mensaje
      },
      { status: cfg.code === "config_invalida" ? 400 : 200, headers: CABECERAS_SIN_CACHE }
    );
  }

  return NextResponse.json<CuerpoSalud>(
    await comprobar({
      clave: cfg.clave,
      modelo: cfg.modelo,
      baseUrl: cfg.baseUrl,
      proveedorId: cfg.proveedorId,
      proveedorNombre: cfg.proveedorNombre,
      protocolo: cfg.protocolo,
      esPropia: true,
      esPersonalizada: cfg.esPersonalizada
    }),
    { headers: CABECERAS_SIN_CACHE }
  );
}
