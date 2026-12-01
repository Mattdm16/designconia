"use client";

import { BotonTema } from "@/components/BotonTema";
import { ClaveIAPanel } from "@/components/ClaveIA";
import { Icono } from "@/components/Icono";
import { NubePanel } from "@/components/Nube";
import type { EntradaConfigIA } from "@/hooks/useClaveIA";
import type { EstadoSyncNube, ModoAuthNube } from "@/hooks/useNube";
import type { ConfigIASesion } from "@/lib/clave";
import type { ResumenProyectoNube } from "@/lib/nube";

export function AjustesSeccion({
  temaOscuro,
  onAlternarTema,
  nubeLista,
  nubeEmail,
  nubeOcupado,
  nubeMensaje,
  proyectosNube,
  proyectoActivoId,
  proyectoActivoNombre,
  estadoSync,
  onAbrirAuth,
  onSalirNube,
  onRefrescarNube,
  onCrearProyectoNube,
  onAbrirProyectoNube,
  onGuardarAhoraNube,
  onRecargarRemotoNube,
  onRenombrarProyectoNube,
  onEliminarProyectoNube,
  estadoAsistente,
  asistenteFalla,
  hayClave,
  configIA,
  onGuardarClave,
  onBorrarClave,
  hayAlgoQueBorrar,
  alcanceBloqueado,
  onEmpezarDeCero
}: {
  temaOscuro?: boolean;
  onAlternarTema?: () => void;
  nubeLista: boolean;
  nubeEmail: string | null;
  nubeOcupado: boolean;
  nubeMensaje: string | null;
  proyectosNube: ResumenProyectoNube[];
  proyectoActivoId: string | null;
  proyectoActivoNombre: string | null;
  estadoSync: EstadoSyncNube;
  onAbrirAuth: (modo: ModoAuthNube) => void;
  onSalirNube: () => void;
  onRefrescarNube: () => void;
  onCrearProyectoNube: (nombre: string, usarTrabajoActual: boolean) => void;
  onAbrirProyectoNube: (id: string) => void;
  onGuardarAhoraNube: (opciones?: { forzar?: boolean; nombre?: string }) => void;
  onRecargarRemotoNube: () => void;
  onRenombrarProyectoNube: (id: string, nuevoNombre: string) => Promise<boolean>;
  onEliminarProyectoNube: (id: string) => void;
  estadoAsistente: string;
  asistenteFalla: boolean;
  hayClave: boolean;
  configIA?: ConfigIASesion | null;
  onGuardarClave: (clave: EntradaConfigIA) => boolean | void;
  onBorrarClave: () => void;
  hayAlgoQueBorrar: boolean;
  alcanceBloqueado: boolean;
  onEmpezarDeCero: () => void;
}) {
  return (
    <div className="space-y-3">
      {onAlternarTema && (
        <section
          aria-label="Apariencia de la interfaz"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
        >
          <div>
            <h2 className="font-display text-[13px] font-semibold tracking-tight">Apariencia</h2>
            <p className="mt-0.5 text-[11.5px] text-black/65">
              Tema actual: {temaOscuro ? "Modo oscuro" : "Modo claro"}.
            </p>
          </div>
          <BotonTema oscuro={Boolean(temaOscuro)} onCambiar={onAlternarTema} />
        </section>
      )}

      {nubeLista ? (
        <NubePanel
          sesionEmail={nubeEmail}
          ocupado={nubeOcupado}
          mensaje={nubeMensaje}
          proyectos={proyectosNube}
          proyectoActivoId={proyectoActivoId}
          proyectoActivoNombre={proyectoActivoNombre}
          estadoSync={estadoSync}
          hayTrabajoLocal={hayAlgoQueBorrar}
          onAbrirAuth={onAbrirAuth}
          onSalir={onSalirNube}
          onRefrescar={onRefrescarNube}
          onCrearProyecto={onCrearProyectoNube}
          onAbrirProyecto={onAbrirProyectoNube}
          onGuardarAhora={onGuardarAhoraNube}
          onRecargarRemoto={onRecargarRemotoNube}
          onRenombrarProyecto={onRenombrarProyectoNube}
          onEliminarProyecto={onEliminarProyectoNube}
        />
      ) : (
        <section
          aria-label="Sincronización en la nube"
          className="rounded-[18px] border border-white/60 bg-crema/95 px-4 py-3 shadow-tarjeta"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Icono nombre="nube" className="h-4 w-4 shrink-0 text-black/60" />
            <h2 className="font-display text-[13px] font-semibold tracking-tight">Sincronización en la nube</h2>
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-black/70">
            La nube no está activada en esta instalación. Tus documentos se guardan automáticamente en este navegador;
            puedes llevar una copia a otro equipo desde <strong>Exportar y respaldos</strong>.
          </p>
          <details className="mt-2 text-[11px] text-black/65">
            <summary className="cursor-pointer font-medium hover:text-black">
              Instrucciones técnicas para administradores
            </summary>
            <p className="mt-1 leading-relaxed">
              Crea un proyecto en Supabase, ejecuta{" "}
              <span className="font-mono">supabase/migraciones/002_multiproyectos.sql</span> y configura{" "}
              <span className="font-mono">NEXT_PUBLIC_SUPABASE_URL</span> y{" "}
              <span className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> (ver{" "}
              <span className="font-mono">docs/NUBE.md</span>).
            </p>
          </details>
        </section>
      )}

      <div>
        <div className="flex flex-wrap items-center gap-2 px-1">
          <span
            className={`h-2 w-2 rounded-full ${asistenteFalla ? "bg-terracotta" : "bg-rainfall"}`}
            aria-hidden="true"
          />
          <h2 className="font-display text-[13px] font-semibold tracking-tight">Asistente</h2>
          <span className="text-[11px] text-black/50">{estadoAsistente}</span>
        </div>
        <div className="mt-2">
          <ClaveIAPanel
            hayClave={hayClave}
            configGuardada={configIA}
            onGuardar={onGuardarClave}
            onBorrar={onBorrarClave}
          />
        </div>
      </div>

      <section
        aria-label="Empezar de cero"
        className="rounded-[18px] border border-terracotta/25 bg-crema/95 px-4 py-3 shadow-tarjeta"
      >
        <h2 className="font-display text-[13px] font-semibold tracking-tight text-terracotta">Empezar de cero</h2>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-black/55">
          Descarta todas las conversaciones, documentos y respaldos de este navegador. No se puede deshacer; si solo
          quieres quitar un documento suelto, hazlo desde la pestaña <strong>Documentos</strong>.
        </p>
        <div className="mt-2">
          <button
            type="button"
            onClick={onEmpezarDeCero}
            disabled={!hayAlgoQueBorrar || alcanceBloqueado}
            title={
              alcanceBloqueado
                ? "El proyecto contiene un módulo que esta página no puede descartar"
                : hayAlgoQueBorrar
                  ? "Descartar todo este proyecto y empezar de cero"
                  : "Todavía no hay nada que borrar"
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/50 bg-white px-3 py-1.5 text-xs font-medium text-terracotta hover:border-terracotta disabled:opacity-55"
          >
            <Icono nombre="papelera" className="h-3.5 w-3.5" /> Empezar de cero
          </button>
        </div>
      </section>
    </div>
  );
}
