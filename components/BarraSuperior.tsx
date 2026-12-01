"use client";

import { useEffect, useRef, useState } from "react";

import type { DocMenuItem } from "@/components/Chat";
import { BotonTema } from "@/components/BotonTema";
import { Icono } from "@/components/Icono";
import type { EstadoSyncNube } from "@/hooks/useNube";
import type { ModuloActivo } from "@/hooks/useProyectoStore";

/** Barra superior unificada: cambio rápido entre documentos, estado de nube y acciones. */
export function BarraSuperior({
  variante,
  chatVisible,
  onMostrarChat,
  asistenteFalla,
  etiquetaSalud,
  etiquetaContexto,
  documentos,
  onAbrirDocumento,
  onNuevoDocumento,
  onNuevoHilo,
  hayCambiosSinSubir,
  nubeLista = false,
  nubeEmail = null,
  proyectoActivoNombre = null,
  estadoSync = "sin_sesion",
  onAbrirAuth,
  onGuardarNube,
  onIrNube,
  onSalirNube,
  temaOscuro,
  onAlternarTema,
  onIrProyecto,
  disenoDisponible,
  fichaLista,
  onAbrirDocumentoFinal
}: {
  variante: "inicio" | "trabajo";
  chatVisible?: boolean;
  onMostrarChat?: () => void;
  asistenteFalla: boolean;
  etiquetaSalud: string;
  etiquetaContexto: string;
  documentos: DocMenuItem[];
  onAbrirDocumento: (nivel: DocMenuItem["nivel"], id: string) => void;
  onNuevoDocumento: (modulo: ModuloActivo) => void;
  onNuevoHilo: () => void;
  hayCambiosSinSubir: boolean;
  nubeLista?: boolean;
  nubeEmail?: string | null;
  proyectoActivoNombre?: string | null;
  estadoSync?: EstadoSyncNube;
  onAbrirAuth?: () => void;
  onGuardarNube?: () => void;
  onIrNube?: () => void;
  onSalirNube?: () => void;
  temaOscuro: boolean;
  onAlternarTema: () => void;
  onIrProyecto: () => void;
  disenoDisponible?: boolean;
  fichaLista?: boolean;
  onAbrirDocumentoFinal?: () => void;
}) {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [menuCuentaAbierto, setMenuCuentaAbierto] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cuentaRef = useRef<HTMLDivElement>(null);
  const triggerCuentaRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuAbierto && !menuCuentaAbierto) return;
    const onPointer = (e: MouseEvent) => {
      if (menuAbierto && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuAbierto(false);
      }
      if (menuCuentaAbierto && cuentaRef.current && !cuentaRef.current.contains(e.target as Node)) {
        setMenuCuentaAbierto(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (menuAbierto) {
          setMenuAbierto(false);
          triggerRef.current?.focus({ preventScroll: true });
        }
        if (menuCuentaAbierto) {
          setMenuCuentaAbierto(false);
          triggerCuentaRef.current?.focus({ preventScroll: true });
        }
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuAbierto, menuCuentaAbierto]);

  const indicadorSalud = asistenteFalla ? (
    <button
      type="button"
      onClick={onIrProyecto}
      title="El asistente no puede generar: revisa la clave en Proyecto › Asistente"
      className="flex items-center gap-2 rounded-full border border-terracotta/30 bg-terracotta/10 px-3 py-1 text-[11px] text-black/70 hover:border-terracotta/50"
    >
      <span className="h-2 w-2 rounded-full bg-terracotta" aria-hidden="true" />
      <span className="hidden truncate sm:inline">{etiquetaSalud}</span>
    </button>
  ) : (
    <span className="flex items-center gap-2 text-[11.5px] text-black/65">
      <span
        className={`h-2 w-2 rounded-full ${etiquetaSalud.startsWith("Comprobando") ? "bg-mist" : "bg-rainfall"}`}
        aria-hidden="true"
      />
      <span className="hidden truncate sm:inline">{etiquetaSalud}</span>
    </span>
  );

  const selectorDocumentos = (
    <div className="relative" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setMenuAbierto((v) => !v)}
        aria-expanded={menuAbierto}
        aria-haspopup="menu"
        title="Cambiar de documento o empezar uno nuevo"
        className="inline-flex max-w-[18rem] items-center gap-1.5 rounded-full border border-black/15 bg-white px-3 py-1.5 text-[12px] font-medium text-black/80 hover:border-black/30"
      >
        <Icono nombre="documento" className="h-3.5 w-3.5 shrink-0 text-black/65" />
        <span className="truncate">{etiquetaContexto}</span>
        <Icono nombre="chevron" className={`h-3 w-3 shrink-0 text-black/60 transition-transform ${menuAbierto ? "rotate-90" : ""}`} />
      </button>

      {menuAbierto && (
        <div
          role="menu"
          className="absolute left-0 top-full z-40 mt-1.5 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-black/10 bg-crema p-1.5 shadow-burbuja"
        >
          <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-widest text-black/65">
            Nuevo documento
          </p>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuAbierto(false);
              onNuevoHilo();
            }}
            className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[12px] font-medium hover:bg-black/[0.05]"
          >
            <Icono nombre="mas" className="h-3.5 w-3.5 text-terracotta" /> Empezar por chat
          </button>
          <div className="mt-0.5 grid grid-cols-3 gap-1 px-1 pb-1">
            {(
              [
                ["macro", "+ Marco"],
                ["meso", "+ Programa"],
                ["micro", "+ Asignatura"]
              ] as const
            ).map(([mod, label]) => (
              <button
                key={mod}
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuAbierto(false);
                  onNuevoDocumento(mod);
                }}
                className="whitespace-nowrap rounded-lg border border-black/10 bg-white px-1.5 py-1 text-[11px] font-medium text-black/75 hover:border-black/25"
              >
                {label}
              </button>
            ))}
          </div>

          {documentos.length > 0 && (
            <>
              <div className="my-1 border-t border-black/10" />
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-black/40">
                Documentos del proyecto ({documentos.length})
              </p>
              <div className="max-h-56 space-y-0.5 overflow-y-auto">
                {documentos.map((d) => (
                  <button
                    key={`${d.nivel}:${d.id}`}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuAbierto(false);
                      onAbrirDocumento(d.nivel, d.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[12px] hover:bg-black/[0.05]"
                  >
                    <span className="shrink-0 rounded-full bg-black/[0.06] px-2 py-0.5 text-[10px] font-medium text-black/70">
                      {d.nivel === "macro" ? "Marco" : d.nivel === "meso" ? "Programa" : "Asignatura"}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {d.codigo ? (
                        <span className="mr-1.5 font-mono text-[10.5px] text-black/55">{d.codigo}</span>
                      ) : null}
                      {d.nombre}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );

  const colorPuntoSync =
    estadoSync === "sincronizado"
      ? "bg-rainfall"
      : estadoSync === "guardando"
        ? "bg-mist"
        : estadoSync === "pendiente" || estadoSync === "conflicto" || estadoSync === "error"
          ? "bg-terracotta"
          : "bg-black/35";

  const textoCortoSync =
    estadoSync === "sincronizado"
      ? "Guardado"
      : estadoSync === "guardando"
        ? "Guardando…"
        : estadoSync === "pendiente"
          ? "Por subir"
          : estadoSync === "conflicto"
            ? "Conflicto"
            : estadoSync === "error"
              ? "Sin sync"
              : "Cuenta";

  const controlCuenta = !nubeLista ? (
    hayCambiosSinSubir ? (
      <button
        type="button"
        onClick={onIrNube ?? onIrProyecto}
        title="Tienes cambios locales pendientes de subir a la nube"
        className="inline-flex items-center gap-1 rounded-full bg-terracotta/15 px-2.5 py-1 text-[11px] font-medium text-redwood hover:bg-terracotta/25"
      >
        Sin subir
      </button>
    ) : null
  ) : !nubeEmail ? (
    <button
      type="button"
      onClick={onAbrirAuth}
      title="Iniciar sesión o crear cuenta para sincronizar tus proyectos en la nube"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-black/80 hover:border-terracotta/45 hover:text-black"
    >
      <Icono nombre="nube" className="h-3.5 w-3.5 text-terracotta" />
      <span>Entrar</span>
    </button>
  ) : (
    <div className="relative" ref={cuentaRef}>
      <button
        ref={triggerCuentaRef}
        type="button"
        onClick={() => setMenuCuentaAbierto((v) => !v)}
        aria-expanded={menuCuentaAbierto}
        aria-haspopup="menu"
        title={`${nubeEmail}${proyectoActivoNombre ? ` · ${proyectoActivoNombre}` : ""}`}
        className="inline-flex max-w-[13rem] items-center gap-1.5 rounded-full border border-black/15 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-black/80 hover:border-black/30"
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${colorPuntoSync}`} aria-hidden="true" />
        <span className="truncate">{proyectoActivoNombre || textoCortoSync}</span>
        <Icono
          nombre="chevron"
          className={`h-3 w-3 shrink-0 text-black/55 transition-transform ${menuCuentaAbierto ? "rotate-90" : ""}`}
        />
      </button>

      {menuCuentaAbierto && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-black/10 bg-crema p-2 shadow-burbuja"
        >
          <div className="border-b border-black/10 px-2 pb-2">
            <p className="truncate text-[11.5px] font-semibold text-black">{nubeEmail}</p>
            <p className="mt-0.5 truncate text-[11px] text-black/60">
              {proyectoActivoNombre ? `${proyectoActivoNombre} · ${textoCortoSync}` : "Trabajo local sin vincular"}
            </p>
          </div>
          <div className="mt-1.5 space-y-0.5">
            {onGuardarNube && estadoSync !== "sin_vincular" && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuCuentaAbierto(false);
                  onGuardarNube();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[12px] hover:bg-black/[0.05]"
              >
                <Icono nombre="subir" className="h-3.5 w-3.5 text-rainfall" /> Guardar en la nube ahora
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuCuentaAbierto(false);
                (onIrNube ?? onIrProyecto)();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[12px] hover:bg-black/[0.05]"
            >
              <Icono nombre="nube" className="h-3.5 w-3.5 text-black/65" /> Mis proyectos en la nube
            </button>
            {onSalirNube && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuCuentaAbierto(false);
                  onSalirNube();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[12px] text-terracotta hover:bg-black/[0.05]"
              >
                <Icono nombre="cerrar" className="h-3.5 w-3.5" /> Cerrar sesión
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (variante === "inicio") {
    return (
      <header className="relative z-20 flex shrink-0 flex-wrap items-center gap-2.5 px-4 py-3 sm:px-6">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sow text-papel">
          <Icono nombre="chispa" className="h-4 w-4" />
        </span>
        <h1 className="font-display text-[15px] font-semibold tracking-tight">DesignConia</h1>
        {selectorDocumentos}
        <BotonTema oscuro={temaOscuro} onCambiar={onAlternarTema} />
        <button
          type="button"
          onClick={onIrProyecto}
          title="Proyecto: documentos, copias, respaldo, nube y ajustes"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black/10 bg-crema/95 px-3 py-1.5 text-xs font-medium text-black/70 hover:border-black/25 hover:text-black"
        >
          <Icono nombre="carpeta" className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Proyecto</span>
        </button>
        <div className="ml-auto flex items-center gap-2.5">
          {indicadorSalud}
          {controlCuenta}
        </div>
      </header>
    );
  }

  return (
    <header className="relative z-20 flex shrink-0 flex-wrap items-center gap-2 rounded-[18px] border border-white/60 bg-crema/95 px-3 py-2 shadow-tarjeta">
      {!chatVisible && onMostrarChat && (
        <button
          type="button"
          onClick={onMostrarChat}
          className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-3 py-1.5 text-xs font-medium text-papel hover:bg-redwood"
        >
          <Icono nombre="panel" className="h-3.5 w-3.5" /> Mostrar chat
        </button>
      )}

      {indicadorSalud}
      {selectorDocumentos}

      <div className="ml-auto flex items-center gap-1.5">
        <BotonTema oscuro={temaOscuro} onCambiar={onAlternarTema} />
        {controlCuenta}
        <button
          type="button"
          onClick={onIrProyecto}
          title="Proyecto: documentos, copias, respaldo, nube y ajustes"
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-medium hover:border-black/25"
        >
          <Icono nombre="carpeta" className="h-3.5 w-3.5" /> Proyecto
        </button>
        {disenoDisponible && onAbrirDocumentoFinal && (
          <button
            type="button"
            onClick={onAbrirDocumentoFinal}
            title={
              fichaLista
                ? "Información lista: ver el documento final con la plantilla institucional"
                : "Ver el documento final con la plantilla institucional (te faltan datos por completar)"
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-terracotta px-3 py-1.5 text-xs font-medium text-papel hover:bg-redwood"
          >
            <Icono nombre="libro" className="h-3.5 w-3.5" /> Ver documento final
          </button>
        )}
      </div>
    </header>
  );
}
