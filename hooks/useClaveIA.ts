"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { borrarClaveSesion, guardarClaveSesion, leerClaveSesion } from "@/lib/clave";
import { normalizarClave } from "@/lib/errores";

export type SaludIA = {
  conexion: "ok" | "sin_clave" | "clave_invalida" | "sin_saldo" | "red" | "proveedor";
  ia: boolean;
  modelo: string;
  mensaje: string;
};

/** Estado de la clave propia (BYOK en sessionStorage) y salud de /api/salud. */
export function useClaveIA(mostrarAviso: (texto: string) => void) {
  const [salud, setSalud] = useState<SaludIA | null>(null);
  const [claveUsuario, setClaveUsuario] = useState<string | null>(() => leerClaveSesion());

  const saludRef = useRef<SaludIA | null>(null);
  saludRef.current = salud;
  const claveRef = useRef<string | null>(null);
  claveRef.current = claveUsuario;

  useEffect(() => {
    let vivo = true;
    const propia = claveUsuario;
    const peticion = propia
      ? fetch("/api/salud", {
          method: "POST",
          headers: { "x-clave-ia": propia }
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
  }, [claveUsuario]);

  const cabecerasIA = useCallback((): Record<string, string> => {
    const base: Record<string, string> = { "Content-Type": "application/json" };
    if (claveRef.current) base["x-clave-ia"] = claveRef.current;
    return base;
  }, []);

  const guardarClavePropia = useCallback(
    (clave: string): boolean => {
      const limpia = normalizarClave(clave);
      if (!limpia) {
        mostrarAviso("Escribe una clave válida antes de guardarla.");
        return false;
      }
      try {
        guardarClaveSesion(limpia);
        setClaveUsuario(limpia);
        mostrarAviso("Clave guardada para esta sesión.");
        return true;
      } catch {
        mostrarAviso("Escribe tu clave antes de guardarla.");
        return false;
      }
    },
    [mostrarAviso]
  );

  const borrarClavePropia = useCallback(() => {
    borrarClaveSesion();
    setClaveUsuario(null);
    mostrarAviso("Clave olvidada.");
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
    switch (salud.conexion) {
      case "ok":
        return `Asistente conectado · ${salud.modelo}`;
      case "sin_clave":
        return "Asistente sin configurar";
      case "clave_invalida":
        return "Clave rechazada";
      case "sin_saldo":
        return "Sin saldo";
      case "red":
        return "Sin contacto con DeepSeek";
      default:
        return "Asistente conectado";
    }
  })();

  return {
    salud,
    saludRef,
    claveUsuario,
    cabecerasIA,
    guardarClavePropia,
    borrarClavePropia,
    sinClave,
    problemaClave,
    asistenteFalla,
    etiquetaSalud
  };
}
