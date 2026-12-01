"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  abrirProyectoNube,
  actualizarContrasenaNube,
  cerrarSesionNube,
  eliminarProyectoNube,
  guardarProyectoNube,
  iniciarSesionContrasena,
  iniciarSesionEnlaceMagico,
  listarProyectosNube,
  nombreSugeridoDeEstado,
  normalizarNombreProyectoNube,
  nubeDisponible,
  obtenerClienteNube,
  registrarCuentaNube,
  renombrarProyectoNube,
  solicitarRecuperacionContrasena,
  type ResumenProyectoNube
} from "@/lib/nube";
import { crearEstadoGuardadoV3Vacio } from "@/lib/estadoMicro";
import { folioNuevo } from "@/lib/schema";
import type { EstadoGuardadoV3 } from "@/lib/proyecto";

export type ModoAuthNube = "login" | "registro" | "enlace" | "recuperar" | "nueva_clave";

export type EstadoSyncNube =
  | "sin_sesion"
  | "sin_vincular"
  | "pendiente"
  | "guardando"
  | "sincronizado"
  | "conflicto"
  | "error";

type VinculoLocalNube = {
  proyectoId: string;
  actualizadoEn: string;
  nombre: string;
};

const PREFIJO_VINCULO_NUBE = "designconia.nube.vinculo.";
const DEBOUNCE_AUTOSAVE_MS = 2500;
const APP_VERSION = "0.1.0";

function claveVinculoUsuario(userId: string): string {
  return `${PREFIJO_VINCULO_NUBE}${userId}`;
}

function leerVinculoLocal(userId: string): VinculoLocalNube | null {
  try {
    const raw = window.localStorage.getItem(claveVinculoUsuario(userId));
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<VinculoLocalNube> | null;
    if (!p || typeof p.proyectoId !== "string" || !p.proyectoId.trim()) return null;
    return {
      proyectoId: p.proyectoId.trim(),
      actualizadoEn: typeof p.actualizadoEn === "string" ? p.actualizadoEn : "",
      nombre: typeof p.nombre === "string" ? p.nombre : "Proyecto principal"
    };
  } catch {
    return null;
  }
}

function guardarVinculoLocal(userId: string, vinculo: VinculoLocalNube): void {
  try {
    window.localStorage.setItem(claveVinculoUsuario(userId), JSON.stringify(vinculo));
  } catch {
    /* almacenamiento inaccesible: el vínculo sigue en memoria */
  }
}

function borrarVinculoLocal(userId: string): void {
  try {
    window.localStorage.removeItem(claveVinculoUsuario(userId));
  } catch {
    /* sin efecto */
  }
}

/**
 * Autenticación y sincronización multi-proyecto opcional con Supabase.
 *
 * Mantiene el modo local libre para usuarios sin cuenta y sincroniza en
 * segundo plano cuando el usuario inicia sesión y vincula o abre un proyecto.
 */
export function useNube({
  hidratado,
  versionProyecto,
  obtenerEstadoActual,
  reemplazarEstadoProyecto,
  renombrarProyectoActual,
  mostrarAviso
}: {
  hidratado: boolean;
  versionProyecto: number;
  obtenerEstadoActual: () => EstadoGuardadoV3 | null;
  reemplazarEstadoProyecto: (
    estado: EstadoGuardadoV3 | null,
    opciones?: { mensaje?: string; silencioso?: boolean }
  ) => boolean;
  renombrarProyectoActual: (nombre: string) => boolean;
  mostrarAviso: (texto: string) => void;
}) {
  const [nubeEmail, setNubeEmail] = useState<string | null>(null);
  const [nubeUserId, setNubeUserId] = useState<string | null>(null);
  const [nubeOcupado, setNubeOcupado] = useState(false);
  const [nubeMensaje, setNubeMensaje] = useState<string | null>(null);
  const [proyectosNube, setProyectosNube] = useState<ResumenProyectoNube[]>([]);
  const [proyectoActivoId, setProyectoActivoId] = useState<string | null>(null);
  const [proyectoActivoNombre, setProyectoActivoNombre] = useState<string | null>(null);
  const [estadoSync, setEstadoSync] = useState<EstadoSyncNube>("sin_sesion");

  const [modalAuthAbierto, setModalAuthAbierto] = useState(false);
  const [modoAuth, setModoAuth] = useState<ModoAuthNube>("login");
  const [authMensaje, setAuthMensaje] = useState<string | null>(null);

  const clienteNubeRef = useRef<SupabaseClient | null>(null);
  const ultimoActualizadoEnRef = useRef<string | null>(null);
  const versionSincronizadaRef = useRef<number | null>(null);
  const guardandoAutoRef = useRef(false);
  const userIdCargadoRef = useRef<string | null>(null);
  const estadoSyncRef = useRef<EstadoSyncNube>(estadoSync);
  estadoSyncRef.current = estadoSync;

  const obtenerEstadoRef = useRef(obtenerEstadoActual);
  obtenerEstadoRef.current = obtenerEstadoActual;
  const reemplazarEstadoRef = useRef(reemplazarEstadoProyecto);
  reemplazarEstadoRef.current = reemplazarEstadoProyecto;
  const renombrarLocalRef = useRef(renombrarProyectoActual);
  renombrarLocalRef.current = renombrarProyectoActual;
  const mostrarAvisoRef = useRef(mostrarAviso);
  mostrarAvisoRef.current = mostrarAviso;
  const versionProyectoRef = useRef(versionProyecto);
  versionProyectoRef.current = versionProyecto;
  const nombreActivoRef = useRef(proyectoActivoNombre);
  nombreActivoRef.current = proyectoActivoNombre;

  const sincronizarListaLocal = useCallback((resumen: ResumenProyectoNube) => {
    setProyectosNube((prev) => {
      const sin = prev.filter((p) => p.id !== resumen.id);
      return [resumen, ...sin];
    });
  }, []);

  const cargarCuentaAlEntrar = useCallback(
    async (cliente: SupabaseClient, userId: string, email: string | null) => {
      if (userIdCargadoRef.current === userId) return;
      userIdCargadoRef.current = userId;
      setNubeOcupado(true);
      try {
        const resLista = await listarProyectosNube(cliente);
        if (!resLista.ok) {
          setEstadoSync("error");
          setNubeMensaje(resLista.motivo);
          return;
        }
        setProyectosNube(resLista.proyectos);

        const vinculo = leerVinculoLocal(userId);
        const estadoLocal = obtenerEstadoRef.current();

        if (vinculo) {
          const remoto = resLista.proyectos.find((p) => p.id === vinculo.proyectoId);
          if (remoto) {
            setProyectoActivoId(remoto.id);
            setProyectoActivoNombre(remoto.nombre);
            if (!estadoLocal) {
              const abierto = await abrirProyectoNube(cliente, remoto.id);
              if (abierto.ok) {
                ultimoActualizadoEnRef.current = abierto.resumen.actualizadoEn;
                guardarVinculoLocal(userId, {
                  proyectoId: abierto.resumen.id,
                  actualizadoEn: abierto.resumen.actualizadoEn,
                  nombre: abierto.resumen.nombre
                });
                reemplazarEstadoRef.current(abierto.estado, {
                  mensaje: `Proyecto «${abierto.resumen.nombre}» cargado desde tu cuenta.`
                });
                versionSincronizadaRef.current = versionProyectoRef.current + 1;
                setEstadoSync("sincronizado");
                setNubeMensaje(null);
              }
              return;
            }
            if (vinculo.actualizadoEn && remoto.actualizadoEn && vinculo.actualizadoEn !== remoto.actualizadoEn) {
              ultimoActualizadoEnRef.current = vinculo.actualizadoEn;
              setEstadoSync("conflicto");
              setNubeMensaje(
                `«${remoto.nombre}» tiene cambios más recientes en la nube guardados desde otro dispositivo.`
              );
              return;
            }
            ultimoActualizadoEnRef.current = remoto.actualizadoEn;
            versionSincronizadaRef.current = versionProyectoRef.current;
            setEstadoSync("sincronizado");
            setNubeMensaje(null);
            return;
          }
          borrarVinculoLocal(userId);
        }

        // Si el navegador está vacío y el usuario ya tiene proyectos, abre el más reciente.
        if (!estadoLocal && resLista.proyectos.length > 0) {
          const primero = resLista.proyectos[0];
          const abierto = await abrirProyectoNube(cliente, primero.id);
          if (abierto.ok) {
            setProyectoActivoId(abierto.resumen.id);
            setProyectoActivoNombre(abierto.resumen.nombre);
            ultimoActualizadoEnRef.current = abierto.resumen.actualizadoEn;
            guardarVinculoLocal(userId, {
              proyectoId: abierto.resumen.id,
              actualizadoEn: abierto.resumen.actualizadoEn,
              nombre: abierto.resumen.nombre
            });
            reemplazarEstadoRef.current(abierto.estado, {
              mensaje: `Sesión iniciada (${email ?? "cuenta"}). Cargué tu proyecto «${abierto.resumen.nombre}».`
            });
            versionSincronizadaRef.current = versionProyectoRef.current + 1;
            setEstadoSync("sincronizado");
            setNubeMensaje(null);
            return;
          }
        }

        setProyectoActivoId(null);
        setProyectoActivoNombre(null);
        ultimoActualizadoEnRef.current = null;
        versionSincronizadaRef.current = null;
        setEstadoSync("sin_vincular");
        setNubeMensaje(
          estadoLocal
            ? "Tu trabajo local sigue intacto. Guárdalo como proyecto nuevo o abre uno existente."
            : resLista.proyectos.length === 0
              ? "Todavía no tienes proyectos en la nube. Al crear uno aquí se sincronizará solo."
              : "Elige un proyecto de tu cuenta o crea uno nuevo."
        );
      } finally {
        setNubeOcupado(false);
      }
    },
    []
  );

  /* -------- Suscripción a sesión Supabase -------- */
  useEffect(() => {
    if (!nubeDisponible() || !hidratado) return;
    let vivo = true;
    let desuscribir: (() => void) | null = null;

    // Detecta `type=recovery` antes de que `createClient` limpie el hash de la URL.
    const esRecuperacionEnUrl = (() => {
      try {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const queryParams = new URLSearchParams(window.location.search);
        return hashParams.get("type") === "recovery" || queryParams.get("type") === "recovery";
      } catch {
        return false;
      }
    })();

    if (esRecuperacionEnUrl) {
      setModoAuth("nueva_clave");
      setAuthMensaje("Escribe tu nueva contraseña para completar la recuperación.");
      setModalAuthAbierto(true);
    }

    void (async () => {
      const cliente = await obtenerClienteNube();
      if (!vivo || !cliente) return;
      clienteNubeRef.current = cliente;

      const aplicarSesion = (user: { id: string; email?: string | null } | null) => {
        if (!vivo) return;
        const uid = user?.id ?? null;
        const email = user?.email ?? null;
        setNubeUserId(uid);
        setNubeEmail(email);
        if (!uid) {
          userIdCargadoRef.current = null;
          setProyectosNube([]);
          setProyectoActivoId(null);
          setProyectoActivoNombre(null);
          ultimoActualizadoEnRef.current = null;
          versionSincronizadaRef.current = null;
          setEstadoSync("sin_sesion");
        } else {
          void cargarCuentaAlEntrar(cliente, uid, email);
        }
      };

      const { data } = await cliente.auth.getSession();
      aplicarSesion(data.session?.user ?? null);

      const { data: sub } = cliente.auth.onAuthStateChange((evento, sesion) => {
        if (evento === "PASSWORD_RECOVERY") {
          setModoAuth("nueva_clave");
          setAuthMensaje("Escribe tu nueva contraseña para completar la recuperación.");
          setModalAuthAbierto(true);
        }
        aplicarSesion(sesion?.user ?? null);
      });
      desuscribir = () => sub.subscription.unsubscribe();
    })();
    return () => {
      vivo = false;
      desuscribir?.();
    };
  }, [hidratado, cargarCuentaAlEntrar]);

  /* -------- Auto-guardado con debounce -------- */
  useEffect(() => {
    if (!nubeUserId || !proyectoActivoId || !hidratado) return;
    if (estadoSyncRef.current === "conflicto" || estadoSyncRef.current === "sin_vincular") return;
    if (versionSincronizadaRef.current === versionProyecto) return;

    const estado = obtenerEstadoRef.current();
    if (!estado) return;

    setEstadoSync("pendiente");
    const timer = window.setTimeout(() => {
      const cliente = clienteNubeRef.current;
      const actual = obtenerEstadoRef.current();
      if (!cliente || !actual || guardandoAutoRef.current) return;
      const versionObjetivo = versionProyectoRef.current;
      guardandoAutoRef.current = true;
      setEstadoSync("guardando");

      void guardarProyectoNube(cliente, actual, APP_VERSION, {
        id: proyectoActivoId,
        nombre: nombreActivoRef.current ?? nombreSugeridoDeEstado(actual),
        ultimoActualizadoEn: ultimoActualizadoEnRef.current
      })
        .then((r) => {
          if (r.ok) {
            ultimoActualizadoEnRef.current = r.resumen.actualizadoEn;
            setProyectoActivoNombre(r.resumen.nombre);
            guardarVinculoLocal(nubeUserId, {
              proyectoId: r.resumen.id,
              actualizadoEn: r.resumen.actualizadoEn,
              nombre: r.resumen.nombre
            });
            sincronizarListaLocal(r.resumen);
            versionSincronizadaRef.current = versionObjetivo;
            setEstadoSync(
              versionProyectoRef.current === versionObjetivo ? "sincronizado" : "pendiente"
            );
            setNubeMensaje(null);
            return;
          }
          if (r.noEncontrado) {
            borrarVinculoLocal(nubeUserId);
            setProyectoActivoId(null);
            setProyectoActivoNombre(null);
            ultimoActualizadoEnRef.current = null;
            setEstadoSync("sin_vincular");
            setNubeMensaje(r.motivo);
            return;
          }
          setEstadoSync(r.conflicto ? "conflicto" : "error");
          setNubeMensaje(r.motivo);
        })
        .catch(() => {
          setEstadoSync("error");
          setNubeMensaje("No se pudo sincronizar automáticamente. Revisa tu conexión.");
        })
        .finally(() => {
          guardandoAutoRef.current = false;
        });
    }, DEBOUNCE_AUTOSAVE_MS);

    return () => window.clearTimeout(timer);
  }, [versionProyecto, nubeUserId, proyectoActivoId, hidratado, sincronizarListaLocal]);

  /* -------- Acciones de Auth -------- */
  const abrirModalAuth = useCallback((modo: ModoAuthNube = "login") => {
    setModoAuth(modo);
    setAuthMensaje(null);
    setModalAuthAbierto(true);
  }, []);

  const cerrarModalAuth = useCallback(() => {
    setModalAuthAbierto(false);
    setAuthMensaje(null);
  }, []);

  const obtenerClienteListo = useCallback(async () => {
    const cliente = clienteNubeRef.current ?? (await obtenerClienteNube());
    if (cliente) clienteNubeRef.current = cliente;
    return cliente;
  }, []);

  const entrarContrasena = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      const cliente = await obtenerClienteListo();
      if (!cliente) {
        setAuthMensaje("Supabase no está configurado en esta instalación.");
        return false;
      }
      setNubeOcupado(true);
      setAuthMensaje(null);
      try {
        const r = await iniciarSesionContrasena(cliente, email, password);
        if (!r.ok) {
          setAuthMensaje(r.motivo);
          return false;
        }
        setModalAuthAbierto(false);
        mostrarAvisoRef.current("Sesión iniciada correctamente.");
        return true;
      } finally {
        setNubeOcupado(false);
      }
    },
    [obtenerClienteListo]
  );

  const crearCuenta = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      const cliente = await obtenerClienteListo();
      if (!cliente) {
        setAuthMensaje("Supabase no está configurado en esta instalación.");
        return false;
      }
      setNubeOcupado(true);
      setAuthMensaje(null);
      try {
        const r = await registrarCuentaNube(cliente, email, password);
        if (!r.ok) {
          setAuthMensaje(r.motivo);
          return false;
        }
        if (r.requiereConfirmacion) {
          setAuthMensaje(
            "Cuenta creada. Revisa tu correo y confirma tu dirección antes de iniciar sesión."
          );
          return false;
        }
        setModalAuthAbierto(false);
        mostrarAvisoRef.current("Cuenta creada y sesión iniciada.");
        return true;
      } finally {
        setNubeOcupado(false);
      }
    },
    [obtenerClienteListo]
  );

  const entrarEnlaceMagico = useCallback(
    async (email: string): Promise<boolean> => {
      const cliente = await obtenerClienteListo();
      if (!cliente) {
        setAuthMensaje("Supabase no está configurado en esta instalación.");
        return false;
      }
      setNubeOcupado(true);
      setAuthMensaje(null);
      try {
        const r = await iniciarSesionEnlaceMagico(cliente, email);
        if (!r.ok) {
          setAuthMensaje(r.motivo);
          return false;
        }
        setAuthMensaje("Revisa tu correo: te enviamos un enlace directo para entrar.");
        return true;
      } finally {
        setNubeOcupado(false);
      }
    },
    [obtenerClienteListo]
  );

  const recuperarContrasena = useCallback(
    async (email: string): Promise<boolean> => {
      const cliente = await obtenerClienteListo();
      if (!cliente) {
        setAuthMensaje("Supabase no está configurado en esta instalación.");
        return false;
      }
      setNubeOcupado(true);
      setAuthMensaje(null);
      try {
        const r = await solicitarRecuperacionContrasena(cliente, email);
        if (!r.ok) {
          setAuthMensaje(r.motivo);
          return false;
        }
        setAuthMensaje(
          "Te enviamos un enlace de recuperación a tu correo. Ábrelo desde este mismo sitio."
        );
        return true;
      } finally {
        setNubeOcupado(false);
      }
    },
    [obtenerClienteListo]
  );

  const cambiarContrasena = useCallback(
    async (nuevaPassword: string): Promise<boolean> => {
      const cliente = await obtenerClienteListo();
      if (!cliente) return false;
      setNubeOcupado(true);
      setAuthMensaje(null);
      try {
        const r = await actualizarContrasenaNube(cliente, nuevaPassword);
        if (!r.ok) {
          setAuthMensaje(r.motivo);
          return false;
        }
        setModalAuthAbierto(false);
        setModoAuth("login");
        mostrarAvisoRef.current("Contraseña actualizada correctamente.");
        return true;
      } finally {
        setNubeOcupado(false);
      }
    },
    [obtenerClienteListo]
  );

  const salirNube = useCallback(async () => {
    const cliente = clienteNubeRef.current;
    if (cliente) await cerrarSesionNube(cliente);
    userIdCargadoRef.current = null;
    setNubeEmail(null);
    setNubeUserId(null);
    setProyectosNube([]);
    setProyectoActivoId(null);
    setProyectoActivoNombre(null);
    ultimoActualizadoEnRef.current = null;
    versionSincronizadaRef.current = null;
    setEstadoSync("sin_sesion");
    setNubeMensaje("Sesión cerrada. Tu proyecto local sigue guardado en este navegador.");
    mostrarAvisoRef.current("Sesión de nube cerrada.");
  }, []);

  /* -------- Acciones multi-proyecto -------- */
  const refrescarProyectosNube = useCallback(async () => {
    const cliente = clienteNubeRef.current;
    if (!cliente || !nubeUserId) return;
    setNubeOcupado(true);
    try {
      const r = await listarProyectosNube(cliente);
      if (!r.ok) {
        setNubeMensaje(r.motivo);
        return;
      }
      setProyectosNube(r.proyectos);
    } finally {
      setNubeOcupado(false);
    }
  }, [nubeUserId]);

  const guardarAhoraNube = useCallback(
    async (opciones?: { forzar?: boolean; nombre?: string }) => {
      const cliente = clienteNubeRef.current;
      if (!cliente || !nubeUserId) return;
      const actual = obtenerEstadoRef.current();
      if (!actual) {
        setNubeMensaje("Todavía no hay documentos en tu espacio actual para guardar en la nube.");
        return;
      }
      setNubeOcupado(true);
      setEstadoSync("guardando");
      try {
        const nombreObjetivo = normalizarNombreProyectoNube(
          opciones?.nombre ?? nombreActivoRef.current,
          nombreSugeridoDeEstado(actual)
        );
        let r = await guardarProyectoNube(cliente, actual, APP_VERSION, {
          id: proyectoActivoId,
          nombre: nombreObjetivo,
          ultimoActualizadoEn: ultimoActualizadoEnRef.current,
          forzar: opciones?.forzar
        });
        if (!r.ok && r.conflicto && !opciones?.forzar) {
          const sobrescribir = window.confirm(
            `${r.motivo} ¿Quieres sobrescribir la copia de la nube con tu copia local?`
          );
          if (!sobrescribir) {
            setEstadoSync("conflicto");
            setNubeMensaje(r.motivo);
            return;
          }
          r = await guardarProyectoNube(cliente, actual, APP_VERSION, {
            id: proyectoActivoId,
            nombre: nombreObjetivo,
            forzar: true
          });
        }
        if (r.ok) {
          setProyectoActivoId(r.resumen.id);
          setProyectoActivoNombre(r.resumen.nombre);
          ultimoActualizadoEnRef.current = r.resumen.actualizadoEn;
          guardarVinculoLocal(nubeUserId, {
            proyectoId: r.resumen.id,
            actualizadoEn: r.resumen.actualizadoEn,
            nombre: r.resumen.nombre
          });
          sincronizarListaLocal(r.resumen);
          versionSincronizadaRef.current = versionProyectoRef.current;
          setEstadoSync("sincronizado");
          setNubeMensaje(`Proyecto «${r.resumen.nombre}» guardado en la nube.`);
          mostrarAvisoRef.current(`Guardado en la nube: «${r.resumen.nombre}».`);
        } else {
          setEstadoSync(r.conflicto ? "conflicto" : "error");
          setNubeMensaje(r.motivo);
        }
      } finally {
        setNubeOcupado(false);
      }
    },
    [nubeUserId, proyectoActivoId, sincronizarListaLocal]
  );

  const crearProyectoEnNube = useCallback(
    async (nombreRaw: string, usarTrabajoActual: boolean) => {
      const cliente = clienteNubeRef.current;
      if (!cliente || !nubeUserId) return;
      const nombreLimpio = normalizarNombreProyectoNube(nombreRaw, "Nuevo proyecto");
      const estadoBase = usarTrabajoActual
        ? (obtenerEstadoRef.current() ?? crearEstadoGuardadoV3Vacio(`proyecto_${folioNuevo()}`))
        : crearEstadoGuardadoV3Vacio(`proyecto_${folioNuevo()}`);
      const estadoConNombre: EstadoGuardadoV3 = {
        ...estadoBase,
        proyecto: { ...estadoBase.proyecto, nombre: nombreLimpio }
      };

      if (
        !usarTrabajoActual &&
        obtenerEstadoRef.current() !== null &&
        !proyectoActivoId &&
        !window.confirm(
          "Tienes un trabajo local sin vincular a la nube. Crear un proyecto vacío lo reemplazará en este navegador. ¿Continuar?"
        )
      ) {
        return;
      }

      setNubeOcupado(true);
      try {
        const r = await guardarProyectoNube(cliente, estadoConNombre, APP_VERSION, {
          nombre: nombreLimpio
        });
        if (!r.ok) {
          setNubeMensaje(r.motivo);
          return;
        }
        reemplazarEstadoRef.current(estadoConNombre, {
          mensaje: `Proyecto «${r.resumen.nombre}» creado en tu cuenta.`
        });
        setProyectoActivoId(r.resumen.id);
        setProyectoActivoNombre(r.resumen.nombre);
        ultimoActualizadoEnRef.current = r.resumen.actualizadoEn;
        guardarVinculoLocal(nubeUserId, {
          proyectoId: r.resumen.id,
          actualizadoEn: r.resumen.actualizadoEn,
          nombre: r.resumen.nombre
        });
        sincronizarListaLocal(r.resumen);
        versionSincronizadaRef.current = versionProyectoRef.current + 1;
        setEstadoSync("sincronizado");
        setNubeMensaje(null);
      } finally {
        setNubeOcupado(false);
      }
    },
    [nubeUserId, proyectoActivoId, sincronizarListaLocal]
  );

  const abrirDesdeNube = useCallback(
    async (proyectoId: string) => {
      const cliente = clienteNubeRef.current;
      if (!cliente || !nubeUserId) return;
      const actual = obtenerEstadoRef.current();
      const hayCambiosLocales =
        actual !== null &&
        (proyectoActivoId === null || versionSincronizadaRef.current !== versionProyectoRef.current);

      if (
        hayCambiosLocales &&
        proyectoId !== proyectoActivoId &&
        !window.confirm(
          proyectoActivoId === null
            ? "Tienes un proyecto local sin guardar en la nube. Si abres este proyecto de la nube, reemplazará lo que ves en este navegador. ¿Continuar?"
            : "Tienes cambios recientes aún pendientes de subir. Si cambias de proyecto ahora se perderán esos últimos segundos. ¿Continuar?"
        )
      ) {
        return;
      }

      setNubeOcupado(true);
      try {
        const r = await abrirProyectoNube(cliente, proyectoId);
        if (!r.ok) {
          setNubeMensaje(r.motivo);
          return;
        }
        setProyectoActivoId(r.resumen.id);
        setProyectoActivoNombre(r.resumen.nombre);
        ultimoActualizadoEnRef.current = r.resumen.actualizadoEn;
        guardarVinculoLocal(nubeUserId, {
          proyectoId: r.resumen.id,
          actualizadoEn: r.resumen.actualizadoEn,
          nombre: r.resumen.nombre
        });
        reemplazarEstadoRef.current(r.estado, {
          mensaje: `Abierto proyecto «${r.resumen.nombre}».`
        });
        versionSincronizadaRef.current = versionProyectoRef.current + 1;
        setEstadoSync("sincronizado");
        setNubeMensaje(null);
      } finally {
        setNubeOcupado(false);
      }
    },
    [nubeUserId, proyectoActivoId]
  );

  const recargarDesdeNubeActivo = useCallback(async () => {
    if (!proyectoActivoId) return;
    const cliente = clienteNubeRef.current;
    if (!cliente || !nubeUserId) return;
    setNubeOcupado(true);
    try {
      const r = await abrirProyectoNube(cliente, proyectoActivoId);
      if (!r.ok) {
        setNubeMensaje(r.motivo);
        return;
      }
      ultimoActualizadoEnRef.current = r.resumen.actualizadoEn;
      setProyectoActivoNombre(r.resumen.nombre);
      guardarVinculoLocal(nubeUserId, {
        proyectoId: r.resumen.id,
        actualizadoEn: r.resumen.actualizadoEn,
        nombre: r.resumen.nombre
      });
      reemplazarEstadoRef.current(r.estado, {
        mensaje: `Cargada la versión más reciente de «${r.resumen.nombre}».`
      });
      versionSincronizadaRef.current = versionProyectoRef.current + 1;
      setEstadoSync("sincronizado");
      setNubeMensaje(null);
    } finally {
      setNubeOcupado(false);
    }
  }, [nubeUserId, proyectoActivoId]);

  const renombrarEnNube = useCallback(
    async (proyectoId: string, nuevoNombre: string): Promise<boolean> => {
      const cliente = clienteNubeRef.current;
      if (!cliente || !nubeUserId) return false;
      setNubeOcupado(true);
      try {
        const r = await renombrarProyectoNube(cliente, proyectoId, nuevoNombre);
        if (!r.ok) {
          setNubeMensaje(r.motivo);
          return false;
        }
        sincronizarListaLocal(r.resumen);
        if (proyectoId === proyectoActivoId) {
          setProyectoActivoNombre(r.resumen.nombre);
          renombrarLocalRef.current(r.resumen.nombre);
          ultimoActualizadoEnRef.current = r.resumen.actualizadoEn;
          guardarVinculoLocal(nubeUserId, {
            proyectoId: r.resumen.id,
            actualizadoEn: r.resumen.actualizadoEn,
            nombre: r.resumen.nombre
          });
        }
        mostrarAvisoRef.current(`Proyecto renombrado a «${r.resumen.nombre}».`);
        return true;
      } finally {
        setNubeOcupado(false);
      }
    },
    [nubeUserId, proyectoActivoId, sincronizarListaLocal]
  );

  const eliminarDeNube = useCallback(
    async (proyectoId: string) => {
      const cliente = clienteNubeRef.current;
      if (!cliente || !nubeUserId) return;
      const objetivo = proyectosNube.find((p) => p.id === proyectoId);
      if (
        !window.confirm(
          `¿Eliminar «${objetivo?.nombre ?? "este proyecto"}» de tu cuenta en la nube? Esta acción no borra la copia local abierta.`
        )
      ) {
        return;
      }
      setNubeOcupado(true);
      try {
        const r = await eliminarProyectoNube(cliente, proyectoId);
        if (!r.ok) {
          setNubeMensaje(r.motivo);
          return;
        }
        setProyectosNube((prev) => prev.filter((p) => p.id !== proyectoId));
        if (proyectoId === proyectoActivoId) {
          borrarVinculoLocal(nubeUserId);
          setProyectoActivoId(null);
          setProyectoActivoNombre(null);
          ultimoActualizadoEnRef.current = null;
          versionSincronizadaRef.current = null;
          setEstadoSync("sin_vincular");
        }
        mostrarAvisoRef.current("Proyecto eliminado de la nube.");
      } finally {
        setNubeOcupado(false);
      }
    },
    [nubeUserId, proyectoActivoId, proyectosNube]
  );

  const hayCambiosSinSubir =
    Boolean(nubeEmail) && (estadoSync === "pendiente" || estadoSync === "conflicto" || estadoSync === "error");

  return {
    nubeLista: nubeDisponible(),
    nubeEmail,
    nubeOcupado,
    nubeMensaje,
    proyectosNube,
    proyectoActivoId,
    proyectoActivoNombre,
    estadoSync,
    hayCambiosSinSubir,
    modalAuthAbierto,
    modoAuth,
    authMensaje,
    setModoAuth,
    abrirModalAuth,
    cerrarModalAuth,
    entrarContrasena,
    crearCuenta,
    entrarEnlaceMagico,
    recuperarContrasena,
    cambiarContrasena,
    salirNube,
    refrescarProyectosNube,
    crearProyectoEnNube,
    abrirDesdeNube,
    guardarAhoraNube,
    recargarDesdeNubeActivo,
    renombrarEnNube,
    eliminarDeNube
  };
}
