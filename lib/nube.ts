/**
 * DesignConia — persistencia remota opcional en Supabase.
 *
 * Un solo docente, una sola fila: cada cuenta guarda su proyecto V3 completo
 * en `proyectos.datos` (JSONB) con `owner_id = auth.uid()`. Las políticas RLS
 * impiden leer o escribir proyectos ajenos.
 *
 * Sin variables de entorno no hay cliente: la app sigue 100% local. El
 * módulo nunca toca localStorage ni el estado de la página; solo construye
 * y valida el payload que viaja a la nube.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { esEstadoGuardadoV3, type EstadoGuardadoV3 } from "./proyecto.ts";

/** El backend remoto está configurado (URL + clave pública). */
export function nubeDisponible(): boolean {
  try {
    return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()) &&
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());
  } catch {
    return false;
  }
}

let cliente: SupabaseClient | null = null;

/** Cliente perezoso: solo se crea cuando hay configuración. */
export async function obtenerClienteNube(): Promise<SupabaseClient | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!url || !anon) return null;
  if (!cliente) {
    const { createClient } = await import("@supabase/supabase-js");
    cliente = createClient(url, anon);
  }
  return cliente;
}

/** Fila mínima de la tabla `proyectos` (ver supabase/migraciones). */
export type FilaProyecto = {
  owner_id: string;
  datos: EstadoGuardadoV3;
  app_version: string;
};

/** Construye la fila a subir. Lanza si el estado no es un V3 válido. */
export function construirFilaProyecto(
  ownerId: string,
  estado: EstadoGuardadoV3,
  appVersion: string
): FilaProyecto {
  if (!ownerId.trim()) throw new Error("Falta el usuario propietario.");
  if (!esEstadoGuardadoV3(estado)) throw new Error("El estado local no es un proyecto V3 válido.");
  return { owner_id: ownerId, datos: estado, app_version: appVersion };
}

/** Valida lo que baja de la nube antes de tocar el estado local. */
export function validarFilaProyecto(v: unknown): EstadoGuardadoV3 | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const datos = (v as Record<string, unknown>).datos;
  return esEstadoGuardadoV3(datos) ? datos : null;
}

/** Envía un enlace mágico al correo del docente (sin contraseña ni registro abierto). */
export async function iniciarSesionNube(
  c: SupabaseClient,
  email: string
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const limpio = email.trim().toLowerCase();
  if (!/.+@.+\..+/.test(limpio)) return { ok: false, motivo: "Escribe un correo válido." };
  const emailRedirectTo =
    typeof window !== "undefined" ? window.location.origin : undefined;
  const { error } = await c.auth.signInWithOtp({
    email: limpio,
    options: {
      shouldCreateUser: false,
      ...(emailRedirectTo ? { emailRedirectTo } : {})
    }
  });
  if (error) {
    const msg = error.message || "";
    if (/signups not allowed/i.test(msg)) {
      return {
        ok: false,
        motivo: "Esta cuenta no está habilitada. Pide que te inviten desde el panel de Supabase."
      };
    }
    return { ok: false, motivo: msg || "No se pudo enviar el enlace." };
  }
  return { ok: true };
}

export async function cerrarSesionNube(c: SupabaseClient): Promise<void> {
  await c.auth.signOut();
}

export const MAX_BYTES_NUBE = 10_485_760;

/** Sube el proyecto actual, verificando tamaño y conflictos remotos opcionalmente. */
export async function subirProyecto(
  c: SupabaseClient,
  estado: EstadoGuardadoV3,
  appVersion: string,
  opciones?: { ultimoActualizadoEn?: string | null; forzar?: boolean }
): Promise<
  | { ok: true; actualizadoEn: string | null }
  | { ok: false; conflicto?: boolean; actualizadoEn?: string | null; motivo: string }
> {
  const { data: userData, error: userError } = await c.auth.getUser();
  const ownerId = userData.user?.id ?? "";
  if (userError || !ownerId) return { ok: false, motivo: "Inicia sesión primero." };
  let fila: FilaProyecto;
  try {
    fila = construirFilaProyecto(ownerId, estado, appVersion);
  } catch (e) {
    return { ok: false, motivo: e instanceof Error ? e.message : "Estado inválido." };
  }
  const pesoBytes = new TextEncoder().encode(JSON.stringify(fila.datos)).length;
  if (pesoBytes > MAX_BYTES_NUBE) {
    return {
      ok: false,
      motivo: "El proyecto supera el límite de 10 MB de la nube. Reduce imágenes pesadas o archivos antiguos."
    };
  }
  if (!opciones?.forzar && opciones?.ultimoActualizadoEn) {
    const { data: remota } = await c
      .from("proyectos")
      .select("actualizado_en")
      .eq("owner_id", ownerId)
      .maybeSingle();
    const remotoTs = typeof remota?.actualizado_en === "string" ? remota.actualizado_en : null;
    if (remotoTs && remotoTs !== opciones.ultimoActualizadoEn) {
      return {
        ok: false,
        conflicto: true,
        actualizadoEn: remotoTs,
        motivo: "Hay una copia más reciente en la nube (guardada desde otro navegador)."
      };
    }
  }
  const { data: guardada, error } = await c
    .from("proyectos")
    .upsert(fila, { onConflict: "owner_id" })
    .select("actualizado_en")
    .maybeSingle();
  if (error) return { ok: false, motivo: error.message || "No se pudo subir el proyecto." };
  return {
    ok: true,
    actualizadoEn: typeof guardada?.actualizado_en === "string" ? guardada.actualizado_en : null
  };
}

/** Baja la copia remota del docente, validada antes de entregarla. */
export async function bajarProyecto(
  c: SupabaseClient
): Promise<{ ok: true; estado: EstadoGuardadoV3; actualizadoEn: string | null } | { ok: false; motivo: string }> {
  const { data: userData, error: userError } = await c.auth.getUser();
  if (userError || !userData.user) return { ok: false, motivo: "Inicia sesión primero." };
  const { data: fila, error } = await c
    .from("proyectos")
    .select("datos, actualizado_en")
    .eq("owner_id", userData.user.id)
    .maybeSingle();
  if (error) return { ok: false, motivo: error.message || "No se pudo descargar el proyecto." };
  if (!fila) return { ok: false, motivo: "Todavía no hay copia en la nube para esta cuenta." };
  const estado = validarFilaProyecto(fila);
  if (!estado) return { ok: false, motivo: "La copia remota no es un proyecto válido." };
  const rawTs = (fila as Record<string, unknown>).actualizado_en;
  return { ok: true, estado, actualizadoEn: typeof rawTs === "string" ? rawTs : null };
}
