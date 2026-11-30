"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  bajarProyecto,
  cerrarSesionNube,
  iniciarSesionNube,
  nubeDisponible,
  obtenerClienteNube,
  subirProyecto
} from "@/lib/nube";
import { guardarEstadoV3 } from "@/lib/persistencia";
import type { EstadoGuardadoV3 } from "@/lib/proyecto";

/**
 * Sincronización opcional con Supabase + indicador de cambios locales sin subir.
 */
export function useNube(versionProyecto: number, obtenerEstadoActual: () => EstadoGuardadoV3 | null) {
  const [nubeEmail, setNubeEmail] = useState<string | null>(null);
  const [nubeOcupado, setNubeOcupado] = useState(false);
  const [nubeMensaje, setNubeMensaje] = useState<string | null>(null);
  const [versionSincronizada, setVersionSincronizada] = useState<number | null>(null);
  const ultimoActualizadoEnRef = useRef<string | null>(null);
  const clienteNubeRef = useRef<SupabaseClient | null>(null);

  useEffect(() => {
    if (!nubeDisponible()) return;
    let vivo = true;
    let desuscribir: (() => void) | null = null;
    void (async () => {
      const cliente = await obtenerClienteNube();
      if (!vivo || !cliente) return;
      clienteNubeRef.current = cliente;
      const { data } = await cliente.auth.getSession();
      if (vivo) setNubeEmail(data.session?.user?.email ?? null);
      const { data: sub } = cliente.auth.onAuthStateChange((_ev, sesion) => {
        setNubeEmail(sesion?.user?.email ?? null);
      });
      desuscribir = () => sub.subscription.unsubscribe();
    })();
    return () => {
      vivo = false;
      desuscribir?.();
    };
  }, []);

  const entrarNube = useCallback(async (email: string) => {
    const cliente = clienteNubeRef.current ?? (await obtenerClienteNube());
    if (!cliente) {
      setNubeMensaje("La nube no está configurada. Revisa docs/NUBE.md.");
      return;
    }
    clienteNubeRef.current = cliente;
    setNubeOcupado(true);
    try {
      const r = await iniciarSesionNube(cliente, email);
      setNubeMensaje(r.ok ? "Revisa tu correo: te envié un enlace para entrar." : r.motivo);
    } finally {
      setNubeOcupado(false);
    }
  }, []);

  const salirNube = useCallback(async () => {
    const cliente = clienteNubeRef.current;
    if (cliente) await cerrarSesionNube(cliente);
    setNubeEmail(null);
    setVersionSincronizada(null);
    ultimoActualizadoEnRef.current = null;
    setNubeMensaje("Sesión de nube cerrada. Tus datos locales siguen intactos.");
  }, []);

  const subirNube = useCallback(async () => {
    const cliente = clienteNubeRef.current;
    if (!cliente) return;
    const base = obtenerEstadoActual();
    if (!base) {
      setNubeMensaje("Todavía no hay proyecto que subir.");
      return;
    }
    setNubeOcupado(true);
    try {
      let r = await subirProyecto(cliente, base, "0.1.0", {
        ultimoActualizadoEn: ultimoActualizadoEnRef.current
      });
      if (!r.ok && r.conflicto) {
        const sobrescribir = window.confirm(
          `${r.motivo} ¿Quieres sobrescribirla con tu copia local?`
        );
        if (!sobrescribir) {
          setNubeMensaje("Subida cancelada para conservar la copia más reciente en la nube.");
          return;
        }
        r = await subirProyecto(cliente, base, "0.1.0", { forzar: true });
      }
      if (r.ok) {
        ultimoActualizadoEnRef.current = r.actualizadoEn;
        setVersionSincronizada(versionProyecto);
        setNubeMensaje("Proyecto guardado en tu cuenta.");
      } else {
        setNubeMensaje(r.motivo);
      }
    } finally {
      setNubeOcupado(false);
    }
  }, [obtenerEstadoActual, versionProyecto]);

  const bajarNube = useCallback(async () => {
    const cliente = clienteNubeRef.current;
    if (!cliente) return;
    if (
      !window.confirm("Esto reemplazará el proyecto actual por la copia guardada en tu cuenta. ¿Continuar?")
    ) {
      return;
    }
    setNubeOcupado(true);
    try {
      const r = await bajarProyecto(cliente);
      if (!r.ok) {
        setNubeMensaje(r.motivo);
        return;
      }
      const guardado = guardarEstadoV3(window.localStorage, r.estado);
      if (!guardado.ok) {
        setNubeMensaje("La copia es válida pero no se pudo guardar en este navegador.");
        return;
      }
      ultimoActualizadoEnRef.current = r.actualizadoEn;
      setVersionSincronizada(versionProyecto);
      window.location.reload();
    } finally {
      setNubeOcupado(false);
    }
  }, [versionProyecto]);

  const hayCambiosSinSubir =
    Boolean(nubeEmail) && versionProyecto > 0 && versionSincronizada !== versionProyecto;

  return {
    nubeLista: nubeDisponible(),
    nubeEmail,
    nubeOcupado,
    nubeMensaje,
    hayCambiosSinSubir,
    entrarNube,
    salirNube,
    subirNube,
    bajarNube
  };
}
