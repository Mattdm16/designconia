"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  borrarClaveSesion,
  guardarConfigIASesion,
  leerConfigIASesion,
  type ConfigIASesion
} from "@/lib/clave";
import { normalizarClave } from "@/lib/errores";
import {
  normalizarModeloIA,
  obtenerProveedorIA,
  type ProveedorIAId
} from "@/lib/proveedorIA";

export type SaludIA = {
  conexion: "ok" | "sin_clave" | "clave_invalida" | "sin_saldo" | "red" | "proveedor";
  ia: boolean;
  modelo: string;
  proveedor?: string;
  proveedorId?: ProveedorIAId;
  mensaje: string;
};

export type EntradaConfigIA =
  | string
  | {
      clave?: string;
      proveedor: ProveedorIAId;
      modelo?: string;
      urlBase?: string;
    };

function construirCabecerasConfig(cfg: ConfigIASesion): Record<string, string> {
  const cabeceras: Record<string, string> = {
    "x-clave-ia": cfg.clave,
    "x-proveedor-ia": cfg.proveedor
  };
  if (cfg.modelo) cabeceras["x-modelo-ia"] = cfg.modelo;
  if (cfg.urlBase) cabeceras["x-url-ia"] = cfg.urlBase;
  return cabeceras;
}

/** Estado de la configuración propia (BYOK en sessionStorage) y salud de /api/salud. */
export function useClaveIA(mostrarAviso: (texto: string) => void) {
  const [salud, setSalud] = useState<SaludIA | null>(null);
  const [configUsuario, setConfigUsuario] = useState<ConfigIASesion | null>(() => leerConfigIASesion());

  const saludRef = useRef<SaludIA | null>(null);
  saludRef.current = salud;
  const configRef = useRef<ConfigIASesion | null>(null);
  configRef.current = configUsuario;

  useEffect(() => {
    let vivo = true;
    const propia = configUsuario;
    const peticion = propia
      ? fetch("/api/salud", {
          method: "POST",
          headers: construirCabecerasConfig(propia)
        })
      : fetch("/api/salud");
    peticion
      .then((r) => r.json() as Promise<SaludIA>)
      .then((d) => {
        if (vivo) setSalud(d);
      })
      .catch(() => {
        if (vivo) {
          setSalud({
            conexion: "red",
            ia: false,
            modelo: "?",
            mensaje: "No se pudo comprobar la configuración del asistente."
          });
        }
      });
    return () => {
      vivo = false;
    };
  }, [configUsuario]);

  const cabecerasIA = useCallback((): Record<string, string> => {
    const base: Record<string, string> = { "Content-Type": "application/json" };
    if (configRef.current) {
      Object.assign(base, construirCabecerasConfig(configRef.current));
    }
    return base;
  }, []);

  const guardarClavePropia = useCallback(
    (entrada: EntradaConfigIA): boolean => {
      const esCadena = typeof entrada === "string";
      const claveNueva = normalizarClave(esCadena ? entrada : entrada.clave);
      const claveFinal = claveNueva || configRef.current?.clave || "";
      if (!claveFinal) {
        mostrarAviso("Escribe una clave válida antes de guardarla.");
        return false;
      }
      const proveedor = esCadena
        ? undefined
        : (obtenerProveedorIA(entrada.proveedor)?.id ?? "deepseek");
      const modelo = esCadena ? undefined : normalizarModeloIA(entrada.modelo);
      const urlBase = esCadena ? undefined : entrada.urlBase?.trim();

      if (proveedor === "custom") {
        if (!urlBase) {
          mostrarAviso("Indica la URL base para la API personalizada.");
          return false;
        }
        if (!modelo) {
          mostrarAviso("Indica el identificador del modelo para la API personalizada.");
          return false;
        }
      }

      try {
        const guardada = guardarConfigIASesion({
          clave: claveFinal,
          proveedor,
          modelo,
          urlBase
        });
        setConfigUsuario(guardada);
        const nombreProv = obtenerProveedorIA(guardada.proveedor)?.nombre ?? guardada.proveedor;
        mostrarAviso(`Configuración guardada para esta sesión (${nombreProv}).`);
        return true;
      } catch {
        mostrarAviso("No se pudo guardar la clave ingresada.");
        return false;
      }
    },
    [mostrarAviso]
  );

  const borrarClavePropia = useCallback(() => {
    borrarClaveSesion();
    setConfigUsuario(null);
    mostrarAviso("Configuración de IA olvidada.");
  }, [mostrarAviso]);

  const sinClave = salud !== null && salud.conexion === "sin_clave";
  const problemaClave =
    salud !== null &&
    salud.conexion !== "sin_clave" &&
    salud.conexion !== "ok" &&
    salud.conexion !== "proveedor";
  const asistenteFalla = sinClave || problemaClave;

  const etiquetaSalud = (() => {
    if (salud === null) return "Comprobando…";
    const destino = salud.proveedor ? `${salud.proveedor} · ${salud.modelo}` : salud.modelo;
    switch (salud.conexion) {
      case "ok":
        return `Asistente conectado · ${destino}`;
      case "sin_clave":
        return "Asistente sin configurar";
      case "clave_invalida":
        return "Clave rechazada";
      case "sin_saldo":
        return "Sin saldo";
      case "red":
        return `Sin contacto con ${salud.proveedor || "el proveedor"}`;
      default:
        return "Asistente conectado";
    }
  })();

  return {
    salud,
    saludRef,
    configUsuario,
    claveUsuario: configUsuario?.clave ?? null,
    cabecerasIA,
    guardarClavePropia,
    borrarClavePropia,
    sinClave,
    problemaClave,
    asistenteFalla,
    etiquetaSalud
  };
}
