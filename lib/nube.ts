/**
 * DesignConia — persistencia remota y autenticación en Supabase.
 *
 * Cada cuenta puede guardar múltiples proyectos curriculares V3 en
 * `public.proyectos`, protegidos por RLS (`owner_id = auth.uid()`).
 *
 * Sin variables de entorno no hay cliente: la app sigue 100% funcional en local.
 * Este módulo es puro salvo las llamadas explícitas al cliente inyectado.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { esEstadoGuardadoV3, type EstadoGuardadoV3 } from "./proyecto.ts";

/** Extrae el origin limpio (`https://xxxx.supabase.co`) aunque se haya pegado `/rest/v1` o barras finales. */
export function normalizarUrlSupabase(raw: string | undefined): string {
  const limpia = raw?.trim() ?? "";
  if (!limpia) return "";
  try {
    return new URL(limpia).origin;
  } catch {
    return limpia.replace(/\/+$/, "");
  }
}

/** El backend remoto está configurado (URL + clave pública). */
export function nubeDisponible(): boolean {
  try {
    return Boolean(normalizarUrlSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL)) &&
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());
  } catch {
    return false;
  }
}

let cliente: SupabaseClient | null = null;

/** Cliente perezoso: solo se crea cuando hay configuración. */
export async function obtenerClienteNube(): Promise<SupabaseClient | null> {
  const url = normalizarUrlSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!url || !anon) return null;
  if (!cliente) {
    const { createClient } = await import("@supabase/supabase-js");
    cliente = createClient(url, anon);
  }
  return cliente;
}

export const MAX_BYTES_NUBE = 10_485_760;
export const MAX_NOMBRE_PROYECTO_NUBE = 120;

/** Metadatos ligeros de un proyecto en la nube para listar sin bajar todo el JSONB. */
export type ResumenProyectoNube = {
  id: string;
  nombre: string;
  totalMarcos: number;
  totalProgramas: number;
  totalAsignaturas: number;
  actualizadoEn: string;
};

/** Fila mínima heredada de la tabla `proyectos` (compatibilidad con pruebas previas). */
export type FilaProyecto = {
  owner_id: string;
  datos: EstadoGuardadoV3;
  app_version: string;
};

/** Fila completa de un proyecto en `public.proyectos` (migración 002). */
export type FilaProyectoNube = {
  id?: string;
  owner_id: string;
  nombre: string;
  datos: EstadoGuardadoV3;
  total_marcos: number;
  total_programas: number;
  total_asignaturas: number;
  app_version: string;
};

/** Limpia y acota el nombre visible de un proyecto en la nube. */
export function normalizarNombreProyectoNube(nombre: unknown, respaldo = "Proyecto principal"): string {
  const texto = typeof nombre === "string" ? nombre.trim().replace(/\s+/g, " ") : "";
  const base = texto || respaldo.trim() || "Proyecto principal";
  return base.slice(0, MAX_NOMBRE_PROYECTO_NUBE);
}

/** Obtiene un nombre descriptivo a partir del contenido del proyecto V3. */
export function nombreSugeridoDeEstado(estado: EstadoGuardadoV3): string {
  const propio = estado.proyecto.nombre.trim();
  if (propio && propio !== "Proyecto" && propio !== "[por definir]") {
    return normalizarNombreProyectoNube(propio);
  }
  const primerMarco = estado.proyecto.marcos.find((m) => m.nombre.trim() && m.nombre.trim() !== "[por definir]")?.nombre;
  if (primerMarco) return normalizarNombreProyectoNube(primerMarco);
  const primerProg = estado.proyecto.programas.find((p) => p.nombre.trim() && p.nombre.trim() !== "[por definir]")?.nombre;
  if (primerProg) return normalizarNombreProyectoNube(primerProg);
  const primeraAsig = estado.proyecto.asignaturas.find(
    (a) => a.microcurriculo.ident.asignatura.trim() && a.microcurriculo.ident.asignatura.trim() !== "[por definir]"
  )?.microcurriculo.ident.asignatura;
  if (primeraAsig) return normalizarNombreProyectoNube(primeraAsig);
  return "Proyecto principal";
}

/** Construye la fila básica. Lanza si el estado no es un V3 válido. */
export function construirFilaProyecto(
  ownerId: string,
  estado: EstadoGuardadoV3,
  appVersion: string
): FilaProyecto {
  if (!ownerId.trim()) throw new Error("Falta el usuario propietario.");
  if (!esEstadoGuardadoV3(estado)) throw new Error("El estado local no es un proyecto V3 válido.");
  return { owner_id: ownerId, datos: estado, app_version: appVersion };
}

/** Construye la fila multi-proyecto completa con metadatos y conteos. */
export function construirFilaProyectoNube(
  ownerId: string,
  estado: EstadoGuardadoV3,
  appVersion: string,
  opciones?: { id?: string; nombre?: string }
): FilaProyectoNube {
  const base = construirFilaProyecto(ownerId, estado, appVersion);
  const id = typeof opciones?.id === "string" && opciones.id.trim() ? opciones.id.trim() : undefined;
  const nombre = normalizarNombreProyectoNube(opciones?.nombre, nombreSugeridoDeEstado(estado));
  return {
    ...(id ? { id } : {}),
    owner_id: base.owner_id,
    nombre,
    datos: base.datos,
    total_marcos: estado.proyecto.marcos.length,
    total_programas: estado.proyecto.programas.length,
    total_asignaturas: estado.proyecto.asignaturas.length,
    app_version: base.app_version
  };
}

/** Valida lo que baja de la nube antes de tocar el estado local. */
export function validarFilaProyecto(v: unknown): EstadoGuardadoV3 | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const datos = (v as Record<string, unknown>).datos;
  return esEstadoGuardadoV3(datos) ? datos : null;
}

/** Valida un resumen ligero devuelto al listar proyectos. */
export function validarResumenProyectoNube(v: unknown): ResumenProyectoNube | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id.trim()) return null;
  const actualizadoEn = typeof o.actualizado_en === "string" ? o.actualizado_en : "";
  const entero = (n: unknown) =>
    typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  return {
    id: o.id.trim(),
    nombre: normalizarNombreProyectoNube(o.nombre),
    totalMarcos: entero(o.total_marcos),
    totalProgramas: entero(o.total_programas),
    totalAsignaturas: entero(o.total_asignaturas),
    actualizadoEn
  };
}

/** Traduce errores frecuentes de Supabase Auth a mensajes claros en español. */
export function traducirErrorAuth(mensajeRaw: string): string {
  const msg = mensajeRaw.trim();
  if (!msg) return "No se pudo completar la operación de autenticación.";
  if (/invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
  if (/email not confirmed/i.test(msg)) {
    return "Aún no has confirmado tu correo. Revisa tu bandeja de entrada (o spam).";
  }
  if (/user already registered|already been registered/i.test(msg)) {
    return "Ese correo ya está registrado. Inicia sesión o usa «Olvidé mi contraseña».";
  }
  if (/password should be at least/i.test(msg)) {
    return "La contraseña debe tener al menos 6 caracteres.";
  }
  if (/signups not allowed/i.test(msg)) {
    return "El registro abierto está desactivado en la configuración de Supabase Auth.";
  }
  if (/rate limit|too many requests|for security purposes/i.test(msg)) {
    return "Demasiados intentos seguidos. Espera un minuto antes de volver a intentarlo.";
  }
  if (/same password|different from the old password/i.test(msg)) {
    return "La nueva contraseña debe ser distinta a la anterior.";
  }
  return msg;
}

function validarEmailBasico(email: string): string | null {
  const limpio = email.trim().toLowerCase();
  return /.+@.+\..+/.test(limpio) ? limpio : null;
}

function origenActual(): string | undefined {
  return typeof window !== "undefined" ? window.location.origin : undefined;
}

/** Inicia sesión con correo y contraseña. */
export async function iniciarSesionContrasena(
  c: SupabaseClient,
  email: string,
  password: string
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const limpio = validarEmailBasico(email);
  if (!limpio) return { ok: false, motivo: "Escribe un correo válido." };
  if (!password) return { ok: false, motivo: "Escribe tu contraseña." };
  const { error } = await c.auth.signInWithPassword({ email: limpio, password });
  if (error) return { ok: false, motivo: traducirErrorAuth(error.message) };
  return { ok: true };
}

/** Crea una cuenta nueva con correo y contraseña. */
export async function registrarCuentaNube(
  c: SupabaseClient,
  email: string,
  password: string
): Promise<{ ok: true; requiereConfirmacion: boolean } | { ok: false; motivo: string }> {
  const limpio = validarEmailBasico(email);
  if (!limpio) return { ok: false, motivo: "Escribe un correo válido." };
  if (password.length < 6) {
    return { ok: false, motivo: "La contraseña debe tener al menos 6 caracteres." };
  }
  const emailRedirectTo = origenActual();
  const { data, error } = await c.auth.signUp({
    email: limpio,
    password,
    options: emailRedirectTo ? { emailRedirectTo } : undefined
  });
  if (error) return { ok: false, motivo: traducirErrorAuth(error.message) };
  return { ok: true, requiereConfirmacion: !data.session };
}

/** Envía un enlace mágico al correo (acepta cuentas existentes y nuevas). */
export async function iniciarSesionEnlaceMagico(
  c: SupabaseClient,
  email: string
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const limpio = validarEmailBasico(email);
  if (!limpio) return { ok: false, motivo: "Escribe un correo válido." };
  const emailRedirectTo = origenActual();
  const { error } = await c.auth.signInWithOtp({
    email: limpio,
    options: {
      shouldCreateUser: true,
      ...(emailRedirectTo ? { emailRedirectTo } : {})
    }
  });
  if (error) return { ok: false, motivo: traducirErrorAuth(error.message) };
  return { ok: true };
}

/** Alias compatible con el nombre previo. */
export const iniciarSesionNube = iniciarSesionEnlaceMagico;

/** Envía correo de recuperación de contraseña. */
export async function solicitarRecuperacionContrasena(
  c: SupabaseClient,
  email: string
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const limpio = validarEmailBasico(email);
  if (!limpio) return { ok: false, motivo: "Escribe un correo válido." };
  const redirectTo = origenActual();
  const { error } = await c.auth.resetPasswordForEmail(
    limpio,
    redirectTo ? { redirectTo } : undefined
  );
  if (error) return { ok: false, motivo: traducirErrorAuth(error.message) };
  return { ok: true };
}

/** Actualiza la contraseña del usuario autenticado (p. ej. tras enlace de recuperación). */
export async function actualizarContrasenaNube(
  c: SupabaseClient,
  nuevaPassword: string
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  if (nuevaPassword.length < 6) {
    return { ok: false, motivo: "La nueva contraseña debe tener al menos 6 caracteres." };
  }
  const { error } = await c.auth.updateUser({ password: nuevaPassword });
  if (error) return { ok: false, motivo: traducirErrorAuth(error.message) };
  return { ok: true };
}

export async function cerrarSesionNube(c: SupabaseClient): Promise<void> {
  await c.auth.signOut();
}

/** Lista los proyectos guardados del usuario ordenados del más reciente al más antiguo. */
export async function listarProyectosNube(
  c: SupabaseClient
): Promise<{ ok: true; proyectos: ResumenProyectoNube[] } | { ok: false; motivo: string }> {
  const { data: userData, error: userError } = await c.auth.getUser();
  const ownerId = userData.user?.id ?? "";
  if (userError || !ownerId) return { ok: false, motivo: "Inicia sesión primero." };

  const { data, error } = await c
    .from("proyectos")
    .select("id, nombre, total_marcos, total_programas, total_asignaturas, actualizado_en")
    .eq("owner_id", ownerId)
    .order("actualizado_en", { ascending: false });

  if (error) return { ok: false, motivo: error.message || "No se pudo consultar tus proyectos." };

  const proyectos: ResumenProyectoNube[] = [];
  for (const fila of data ?? []) {
    const r = validarResumenProyectoNube(fila);
    if (r) proyectos.push(r);
  }
  return { ok: true, proyectos };
}

/** Descarga y valida un proyecto específico por su id. */
export async function abrirProyectoNube(
  c: SupabaseClient,
  proyectoId: string
): Promise<
  | { ok: true; resumen: ResumenProyectoNube; estado: EstadoGuardadoV3 }
  | { ok: false; motivo: string }
> {
  const { data: userData, error: userError } = await c.auth.getUser();
  const ownerId = userData.user?.id ?? "";
  if (userError || !ownerId) return { ok: false, motivo: "Inicia sesión primero." };

  const { data: fila, error } = await c
    .from("proyectos")
    .select("id, nombre, datos, total_marcos, total_programas, total_asignaturas, actualizado_en")
    .eq("id", proyectoId)
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (error) return { ok: false, motivo: error.message || "No se pudo abrir el proyecto." };
  if (!fila) return { ok: false, motivo: "Ese proyecto ya no está disponible en tu cuenta." };

  const estado = validarFilaProyecto(fila);
  const resumen = validarResumenProyectoNube(fila);
  if (!estado || !resumen) {
    return { ok: false, motivo: "La copia remota no corresponde a un proyecto válido." };
  }
  return { ok: true, resumen, estado };
}

/** Crea un proyecto nuevo o actualiza uno existente verificando conflictos y límite de 10 MB. */
export async function guardarProyectoNube(
  c: SupabaseClient,
  estado: EstadoGuardadoV3,
  appVersion: string,
  opciones?: {
    id?: string | null;
    nombre?: string;
    ultimoActualizadoEn?: string | null;
    forzar?: boolean;
  }
): Promise<
  | { ok: true; resumen: ResumenProyectoNube }
  | { ok: false; conflicto?: boolean; noEncontrado?: boolean; actualizadoEn?: string | null; motivo: string }
> {
  const { data: userData, error: userError } = await c.auth.getUser();
  const ownerId = userData.user?.id ?? "";
  if (userError || !ownerId) return { ok: false, motivo: "Inicia sesión primero." };

  let fila: FilaProyectoNube;
  try {
    fila = construirFilaProyectoNube(ownerId, estado, appVersion, {
      id: opciones?.id ?? undefined,
      nombre: opciones?.nombre
    });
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

  if (fila.id) {
    if (!opciones?.forzar && opciones?.ultimoActualizadoEn) {
      const { data: remota, error: errCheck } = await c
        .from("proyectos")
        .select("actualizado_en")
        .eq("id", fila.id)
        .eq("owner_id", ownerId)
        .maybeSingle();
      if (errCheck) return { ok: false, motivo: errCheck.message || "No se pudo comprobar la versión remota." };
      if (!remota) {
        return {
          ok: false,
          noEncontrado: true,
          motivo: "Este proyecto fue eliminado en otro navegador."
        };
      }
      const remotoTs = typeof remota.actualizado_en === "string" ? remota.actualizado_en : null;
      if (remotoTs && remotoTs !== opciones.ultimoActualizadoEn) {
        return {
          ok: false,
          conflicto: true,
          actualizadoEn: remotoTs,
          motivo: "Hay una copia más reciente de este proyecto en la nube (guardada desde otro navegador)."
        };
      }
    }

    const { id: _id, owner_id: _owner, ...actualizacion } = fila;
    const { data: guardada, error } = await c
      .from("proyectos")
      .update(actualizacion)
      .eq("id", fila.id)
      .eq("owner_id", ownerId)
      .select("id, nombre, total_marcos, total_programas, total_asignaturas, actualizado_en")
      .maybeSingle();

    if (error) return { ok: false, motivo: error.message || "No se pudo guardar el proyecto." };
    if (!guardada) {
      return { ok: false, noEncontrado: true, motivo: "Este proyecto ya no existe en tu cuenta." };
    }
    const resumen = validarResumenProyectoNube(guardada);
    if (!resumen) return { ok: false, motivo: "Respuesta inesperada al guardar en la nube." };
    return { ok: true, resumen };
  }

  const { data: creada, error } = await c
    .from("proyectos")
    .insert(fila)
    .select("id, nombre, total_marcos, total_programas, total_asignaturas, actualizado_en")
    .single();

  if (error) return { ok: false, motivo: error.message || "No se pudo crear el proyecto en la nube." };
  const resumen = validarResumenProyectoNube(creada);
  if (!resumen) return { ok: false, motivo: "Respuesta inesperada al crear el proyecto en la nube." };
  return { ok: true, resumen };
}

/** Renombra un proyecto existente en la nube. */
export async function renombrarProyectoNube(
  c: SupabaseClient,
  proyectoId: string,
  nuevoNombre: string
): Promise<{ ok: true; resumen: ResumenProyectoNube } | { ok: false; motivo: string }> {
  const { data: userData, error: userError } = await c.auth.getUser();
  const ownerId = userData.user?.id ?? "";
  if (userError || !ownerId) return { ok: false, motivo: "Inicia sesión primero." };

  const limpio = nuevoNombre.trim().replace(/\s+/g, " ").slice(0, MAX_NOMBRE_PROYECTO_NUBE);
  if (!limpio) return { ok: false, motivo: "El nombre del proyecto no puede estar vacío." };

  const { data, error } = await c
    .from("proyectos")
    .update({ nombre: limpio })
    .eq("id", proyectoId)
    .eq("owner_id", ownerId)
    .select("id, nombre, total_marcos, total_programas, total_asignaturas, actualizado_en")
    .maybeSingle();

  if (error) return { ok: false, motivo: error.message || "No se pudo renombrar el proyecto." };
  const resumen = validarResumenProyectoNube(data);
  if (!resumen) return { ok: false, motivo: "No se encontró el proyecto en la nube." };
  return { ok: true, resumen };
}

/** Elimina un proyecto de la nube (los datos locales en navegador no se tocan salvo que el usuario los borre). */
export async function eliminarProyectoNube(
  c: SupabaseClient,
  proyectoId: string
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const { data: userData, error: userError } = await c.auth.getUser();
  const ownerId = userData.user?.id ?? "";
  if (userError || !ownerId) return { ok: false, motivo: "Inicia sesión primero." };

  const { error } = await c
    .from("proyectos")
    .delete()
    .eq("id", proyectoId)
    .eq("owner_id", ownerId);

  if (error) return { ok: false, motivo: error.message || "No se pudo eliminar el proyecto." };
  return { ok: true };
}

/** Mantiene compatibilidad con el flujo previo: guarda el proyecto más reciente o crea uno. */
export async function subirProyecto(
  c: SupabaseClient,
  estado: EstadoGuardadoV3,
  appVersion: string,
  opciones?: { id?: string | null; nombre?: string; ultimoActualizadoEn?: string | null; forzar?: boolean }
): Promise<
  | { ok: true; actualizadoEn: string | null; id: string }
  | { ok: false; conflicto?: boolean; actualizadoEn?: string | null; motivo: string }
> {
  const r = await guardarProyectoNube(c, estado, appVersion, opciones);
  if (!r.ok) return r;
  return { ok: true, actualizadoEn: r.resumen.actualizadoEn, id: r.resumen.id };
}

/** Mantiene compatibilidad: abre el proyecto más reciente del usuario. */
export async function bajarProyecto(
  c: SupabaseClient,
  proyectoId?: string
): Promise<{ ok: true; estado: EstadoGuardadoV3; actualizadoEn: string | null; id: string } | { ok: false; motivo: string }> {
  let destinoId = proyectoId;
  if (!destinoId) {
    const lista = await listarProyectosNube(c);
    if (!lista.ok) return lista;
    if (lista.proyectos.length === 0) {
      return { ok: false, motivo: "Todavía no hay proyectos en la nube para esta cuenta." };
    }
    destinoId = lista.proyectos[0].id;
  }
  const abierto = await abrirProyectoNube(c, destinoId);
  if (!abierto.ok) return abierto;
  return {
    ok: true,
    estado: abierto.estado,
    actualizadoEn: abierto.resumen.actualizadoEn,
    id: abierto.resumen.id
  };
}
