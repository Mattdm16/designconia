"use client";

import { useState } from "react";

import { Icono } from "@/components/Icono";
import type { EstadoSyncNube, ModoAuthNube } from "@/hooks/useNube";
import type { ResumenProyectoNube } from "@/lib/nube";

function formatearFechaCorta(iso: string): string {
  if (!iso) return "reciente";
  try {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return "reciente";
    return fecha.toLocaleString("es", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "reciente";
  }
}

function etiquetaEstadoSync(estado: EstadoSyncNube): { texto: string; tono: string } {
  switch (estado) {
    case "sincronizado":
      return { texto: "Sincronizado", tono: "bg-rainfall/15 text-rainfall" };
    case "guardando":
      return { texto: "Guardando…", tono: "bg-black/[0.06] text-black/70" };
    case "pendiente":
      return { texto: "Cambios por guardar", tono: "bg-terracotta/15 text-redwood" };
    case "conflicto":
      return { texto: "Conflicto detectado", tono: "bg-terracotta/20 text-redwood" };
    case "error":
      return { texto: "Error al sincronizar", tono: "bg-terracotta/20 text-redwood" };
    case "sin_vincular":
      return { texto: "Trabajo local sin vincular", tono: "bg-black/[0.06] text-black/65" };
    default:
      return { texto: "Sin sesión", tono: "bg-black/[0.04] text-black/55" };
  }
}

/**
 * Panel multi-proyecto en Supabase: acceso rápido al login y gestor de
 * proyectos guardados en la cuenta del usuario.
 */
export function NubePanel({
  sesionEmail,
  ocupado,
  mensaje,
  proyectos,
  proyectoActivoId,
  proyectoActivoNombre,
  estadoSync,
  hayTrabajoLocal,
  onAbrirAuth,
  onSalir,
  onRefrescar,
  onCrearProyecto,
  onAbrirProyecto,
  onGuardarAhora,
  onRecargarRemoto,
  onRenombrarProyecto,
  onEliminarProyecto
}: {
  sesionEmail: string | null;
  ocupado: boolean;
  mensaje: string | null;
  proyectos: ResumenProyectoNube[];
  proyectoActivoId: string | null;
  proyectoActivoNombre: string | null;
  estadoSync: EstadoSyncNube;
  hayTrabajoLocal: boolean;
  onAbrirAuth: (modo: ModoAuthNube) => void;
  onSalir: () => void;
  onRefrescar: () => void;
  onCrearProyecto: (nombre: string, usarTrabajoActual: boolean) => void;
  onAbrirProyecto: (id: string) => void;
  onGuardarAhora: (opciones?: { forzar?: boolean; nombre?: string }) => void;
  onRecargarRemoto: () => void;
  onRenombrarProyecto: (id: string, nuevoNombre: string) => Promise<boolean>;
  onEliminarProyecto: (id: string) => void;
}) {
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nombreEditado, setNombreEditado] = useState("");

  const badge = etiquetaEstadoSync(estadoSync);

  if (!sesionEmail) {
    return (
      <section
        aria-label="Cuenta y proyectos en la nube"
        className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Icono nombre="nube" className="h-4 w-4 shrink-0 text-black/50" />
          <h2 className="font-display text-[13px] font-semibold tracking-tight">Cuenta y nube</h2>
          <span className="inline-flex items-center rounded-full bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-black/55">
            sin sesión
          </span>
        </div>
        <p className="mt-1 text-[11.5px] leading-relaxed text-black/65">
          Inicia sesión o crea una cuenta para guardar varios proyectos en Supabase con auto-guardado y
          abrirlos desde cualquier navegador.
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAbrirAuth("login")}
            className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-3.5 py-1.5 text-xs font-medium text-papel hover:bg-redwood"
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => onAbrirAuth("registro")}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-medium text-black/75 hover:border-black/25"
          >
            Crear cuenta
          </button>
          <button
            type="button"
            onClick={() => onAbrirAuth("enlace")}
            className="text-[11.5px] font-medium text-terracotta hover:underline"
          >
            Entrar con enlace mágico
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Cuenta y proyectos en la nube"
      className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3.5 shadow-tarjeta"
    >
      {/* Cabecera de cuenta */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Icono nombre="nube" className="h-4 w-4 shrink-0 text-rainfall" />
          <h2 className="font-display text-[13px] font-semibold tracking-tight">Cuenta y nube</h2>
          <span className="truncate rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-black/75">
            {sesionEmail}
          </span>
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.tono}`}>
            {badge.texto}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRefrescar}
            disabled={ocupado}
            title="Actualizar lista de proyectos"
            className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-medium text-black/70 hover:border-black/25 disabled:opacity-40"
          >
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => onAbrirAuth("nueva_clave")}
            disabled={ocupado}
            className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-medium text-black/70 hover:border-black/25 disabled:opacity-40"
          >
            Cambiar contraseña
          </button>
          <button
            type="button"
            onClick={onSalir}
            disabled={ocupado}
            className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-medium text-terracotta hover:border-terracotta/40 disabled:opacity-40"
          >
            Cerrar sesión
          </button>
        </div>
      </div>

      {/* Estado del proyecto activo */}
      <div className="mt-2.5 rounded-xl border border-black/10 bg-white/80 px-3 py-2.5">
        {proyectoActivoId ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-black/50">
                Proyecto vinculado en este navegador
              </p>
              <p className="truncate text-[13px] font-semibold text-black">
                {proyectoActivoNombre || "Proyecto sin nombre"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {estadoSync === "conflicto" ? (
                <>
                  <button
                    type="button"
                    onClick={onRecargarRemoto}
                    disabled={ocupado}
                    className="rounded-full bg-terracotta px-3 py-1 text-[11.5px] font-medium text-papel hover:bg-redwood disabled:opacity-40"
                  >
                    Cargar copia de la nube
                  </button>
                  <button
                    type="button"
                    onClick={() => onGuardarAhora({ forzar: true })}
                    disabled={ocupado}
                    className="rounded-full border border-terracotta/40 bg-white px-3 py-1 text-[11.5px] font-medium text-terracotta hover:border-terracotta disabled:opacity-40"
                  >
                    Sobrescribir con mi copia
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onGuardarAhora()}
                  disabled={ocupado}
                  className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1 text-[11.5px] font-medium text-black/80 hover:border-black/25 disabled:opacity-40"
                >
                  <Icono nombre="subir" className="h-3 w-3" /> Guardar ahora
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] text-black/70">
              {hayTrabajoLocal
                ? "Tienes documentos locales sin guardar en tu cuenta."
                : "No hay un proyecto activo vinculado todavía."}
            </p>
            {hayTrabajoLocal && (
              <button
                type="button"
                onClick={() => onCrearProyecto(nombreNuevo || "Proyecto principal", true)}
                disabled={ocupado}
                className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-3 py-1.5 text-[11.5px] font-medium text-papel hover:bg-redwood disabled:opacity-40"
              >
                <Icono nombre="subir" className="h-3.5 w-3.5" /> Guardar trabajo actual en la nube
              </button>
            )}
          </div>
        )}
      </div>

      {/* Crear nuevo proyecto en la nube */}
      <form
        className="mt-3 flex flex-wrap items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          onCrearProyecto(nombreNuevo || "Nuevo proyecto", false);
          setNombreNuevo("");
        }}
      >
        <label className="min-w-0 flex-1 basis-48">
          <span className="sr-only">Nombre del nuevo proyecto en la nube</span>
          <input
            type="text"
            value={nombreNuevo}
            onChange={(e) => setNombreNuevo(e.target.value)}
            maxLength={120}
            placeholder="Nombre para un nuevo proyecto (ej. Ingeniería 2027)"
            className="w-full rounded-lg border border-black/15 bg-white px-3 py-1.5 text-[12px] placeholder:text-black/45 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25"
          />
        </label>
        <button
          type="submit"
          disabled={ocupado}
          className="inline-flex items-center gap-1 rounded-full bg-terracotta px-3 py-1.5 text-xs font-medium text-papel hover:bg-redwood disabled:opacity-40"
        >
          <Icono nombre="mas" className="h-3.5 w-3.5" /> Nuevo en la nube
        </button>
        {hayTrabajoLocal && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              onCrearProyecto(nombreNuevo || "Copia en la nube", true);
              setNombreNuevo("");
            }}
            title="Crea un proyecto nuevo en tu cuenta conservando lo que tienes abierto ahora"
            className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-black/80 hover:border-black/25 disabled:opacity-40"
          >
            Guardar copia aquí
          </button>
        )}
      </form>

      {/* Lista de proyectos en la nube */}
      <div className="mt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-black/50">
          Mis proyectos en la nube ({proyectos.length})
        </p>
        {proyectos.length === 0 ? (
          <p className="mt-1.5 rounded-xl border border-dashed border-black/15 px-3 py-3 text-center text-[12px] text-black/55">
            Aún no hay proyectos guardados en esta cuenta.
          </p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {proyectos.map((p) => {
              const esActivo = p.id === proyectoActivoId;
              const editando = editandoId === p.id;
              return (
                <li
                  key={p.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                    esActivo
                      ? "border-terracotta/40 bg-terracotta/[0.06]"
                      : "border-black/10 bg-white"
                  }`}
                >
                  <div className="min-w-0 flex-1 basis-52">
                    {editando ? (
                      <form
                        className="flex items-center gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void onRenombrarProyecto(p.id, nombreEditado).then((ok) => {
                            if (ok) setEditandoId(null);
                          });
                        }}
                      >
                        <input
                          type="text"
                          value={nombreEditado}
                          onChange={(e) => setNombreEditado(e.target.value)}
                          maxLength={120}
                          autoFocus
                          className="min-w-0 flex-1 rounded-lg border border-black/20 bg-white px-2 py-1 text-[12px]"
                        />
                        <button
                          type="submit"
                          disabled={ocupado}
                          className="rounded-full bg-terracotta px-2.5 py-1 text-[11px] font-medium text-papel"
                        >
                          OK
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditandoId(null)}
                          className="rounded-full border border-black/10 px-2 py-1 text-[11px] text-black/65"
                        >
                          Cancelar
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[12.5px] font-semibold text-black">{p.nombre}</span>
                          {esActivo && (
                            <span className="rounded-full bg-rainfall/15 px-2 py-0.5 text-[10px] font-semibold text-rainfall">
                              Activo
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-black/55">
                          {p.totalMarcos} marco(s) · {p.totalProgramas} programa(s) · {p.totalAsignaturas} asignatura(s)
                          {" · "}
                          {formatearFechaCorta(p.actualizadoEn)}
                        </p>
                      </>
                    )}
                  </div>

                  {!editando && (
                    <div className="flex flex-wrap items-center gap-1">
                      {!esActivo && (
                        <button
                          type="button"
                          onClick={() => onAbrirProyecto(p.id)}
                          disabled={ocupado}
                          className="rounded-full bg-terracotta px-3 py-1 text-[11px] font-medium text-papel hover:bg-redwood disabled:opacity-40"
                        >
                          Abrir
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditandoId(p.id);
                          setNombreEditado(p.nombre);
                        }}
                        disabled={ocupado}
                        className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-medium text-black/75 hover:border-black/25 disabled:opacity-40"
                      >
                        Renombrar
                      </button>
                      <button
                        type="button"
                        onClick={() => onEliminarProyecto(p.id)}
                        disabled={ocupado}
                        className="rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-medium text-terracotta hover:border-terracotta/40 disabled:opacity-40"
                      >
                        Eliminar
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {mensaje && (
        <p className="mt-2 text-[11.5px] leading-relaxed text-black/75" role="status">
          {mensaje}
        </p>
      )}
    </section>
  );
}
