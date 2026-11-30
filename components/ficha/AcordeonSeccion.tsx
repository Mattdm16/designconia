"use client";

import { Icono } from "@/components/Icono";

/**
 * Contenedor de sección en acordeón exclusivo para las fichas curriculares
 * (Macro, Meso y Micro). Muestra estado completo/pendiente, resumen y trazo
 * Pebble cuando es la sección en foco.
 */
export function AcordeonSeccion({
  domId,
  titulo,
  descripcion,
  completa,
  activa,
  resumen,
  extra,
  abierta,
  onAlternar,
  children
}: {
  domId: string;
  titulo: string;
  descripcion: string;
  completa: boolean;
  activa: boolean;
  resumen: string;
  extra?: React.ReactNode;
  abierta: boolean;
  onAlternar: () => void;
  children: React.ReactNode;
}) {
  return (
    <section
      id={domId}
      aria-label={titulo}
      className={`scroll-mt-4 overflow-hidden rounded-[18px] border bg-crema shadow-lienzo transition-colors ${
        activa ? "border-pebble/50 ring-1 ring-pebble/30" : "border-white/60"
      }`}
    >
      <h2>
        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={abierta}
          className="flex w-full items-center gap-2.5 px-4 py-3 text-left"
        >
          <Icono
            nombre="chevron"
            className={`h-4 w-4 shrink-0 text-black/60 transition-transform ${abierta ? "rotate-90" : ""}`}
          />
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
              completa ? "border-rainfall bg-rainfall text-papel" : "border-black/25 text-transparent"
            }`}
            aria-hidden="true"
          >
            <Icono nombre="check" className="h-2.5 w-2.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[15px] font-semibold tracking-tight">{titulo}</span>
              <span className="truncate text-[12px] text-black/65">{resumen}</span>
            </span>
            {!abierta && !completa && (
              <span className="mt-0.5 block truncate text-[12px] text-black/60">{descripcion}</span>
            )}
          </span>
          {extra}
          <span className="sr-only">{completa ? "Sección completa" : "Sección pendiente"}</span>
        </button>
      </h2>

      {abierta && <div className="space-y-3 border-t border-black/[0.07] p-4">{children}</div>}
    </section>
  );
}
